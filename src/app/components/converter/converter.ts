import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpHeaders,
  HttpResponse,
} from '@angular/common/http';
import { Subscription } from 'rxjs';
import { DownloadRequest, VideoPreview } from '../../models/DownloadRequest';
import { Downloadservice } from '../../services/downloadservice';
import { ThemeService } from '../../services/theme.service';
import {
  detectMediaPlatform,
  extractYoutubeVideoId,
  MediaPlatform,
  normalizeMediaUrl,
} from '../../utils/media-url.util';

export interface ToastState {
  message: string;
  type: 'success' | 'error' | 'neutral';
}

export interface QualityOption {
  value: string;
  label: string;
  sublabel: string;
}

@Component({
  selector: 'app-converter',
  imports: [FormsModule],
  templateUrl: './converter.html',
  styleUrl: './converter.css',
})
export class Converter {
  private downloadService = inject(Downloadservice);
  private destroyRef = inject(DestroyRef);
  readonly themeService = inject(ThemeService);

  private activeSubscription: Subscription | null = null;
  private toastTimeoutId: ReturnType<typeof setTimeout> | null = null;

  // --- SIGNALS ---
  urlVideo = signal('');
  formatoSeleccionado = signal<'mp3' | 'mp4'>('mp3');
  calidadSeleccionada = signal('128');
  videoPreview = signal<VideoPreview | null>(null);
  isLoadingPreview = signal(false);
  isLoading = signal(false);
  progressPercent = signal(0);
  statusMessage = signal('Procesando enlace...');
  toast = signal<ToastState | null>(null);

  constructor() {
    // Vista previa instantánea para YouTube mediante oEmbed (sin cookies ni yt-dlp)
    effect((onCleanup) => {
      const videoId = extractYoutubeVideoId(this.urlVideo());

      if (!videoId) {
        this.videoPreview.set(null);
        this.isLoadingPreview.set(false);
        return;
      }

      const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
      let previewSub: Subscription | null = null;

      this.isLoadingPreview.set(true);
      const debounceId = setTimeout(() => {
        previewSub = this.downloadService.getYoutubePreview(canonicalUrl).subscribe({
          next: (preview) => {
            this.videoPreview.set(preview);
            this.isLoadingPreview.set(false);
          },
          error: () => {
            this.videoPreview.set(null);
            this.isLoadingPreview.set(false);
          },
        });
      }, 280);

      onCleanup(() => {
        clearTimeout(debounceId);
        previewSub?.unsubscribe();
      });
    });

    this.destroyRef.onDestroy(() => {
      this.activeSubscription?.unsubscribe();
      this.activeSubscription = null;
      this.clearToastTimer();
    });
  }

  // --- VALIDACIÓN Y DETECCIÓN DE PLATAFORMA ALINEADA CON EL BACKEND ---
  plataformaDetectada = computed<MediaPlatform | null>(() => detectMediaPlatform(this.urlVideo()));
  isUrlValida = computed(() => this.plataformaDetectada() !== null);

  // --- OPCIONES DINÁMICAS ---
  opcionesCalidad = computed<QualityOption[]>(() => {
    if (this.formatoSeleccionado() === 'mp3') {
      return [
        { value: '64', label: '64 kbps', sublabel: 'Ligera' },
        { value: '128', label: '128 kbps', sublabel: 'Normal' },
        { value: '320', label: '320 kbps', sublabel: 'Máxima' },
      ];
    }

    return [
      { value: '360', label: '360p', sublabel: 'Ligera' },
      { value: '720', label: '720p', sublabel: 'HD' },
      { value: '1080', label: '1080p', sublabel: 'Full HD' },
    ];
  });

  cambiarFormato(nuevoFormato: 'mp3' | 'mp4') {
    if (this.isLoading()) return;
    this.formatoSeleccionado.set(nuevoFormato);
    this.calidadSeleccionada.set(nuevoFormato === 'mp3' ? '128' : '720');
  }

  seleccionarCalidad(valor: string) {
    if (this.isLoading()) return;
    this.calidadSeleccionada.set(valor);
  }

  limpiarUrl(form?: NgForm) {
    if (this.isLoading()) return;
    this.urlVideo.set('');
    const urlControl = form?.controls['urlVideo'];
    urlControl?.markAsPristine();
    urlControl?.markAsUntouched();
  }

  convertir(form?: NgForm) {
    if (!this.isUrlValida() || this.isLoading()) return;

    this.activeSubscription?.unsubscribe();
    this.isLoading.set(true);
    this.progressPercent.set(0);
    this.statusMessage.set('Procesando enlace en el servidor...');

    const payload: DownloadRequest = {
      url: normalizeMediaUrl(this.urlVideo()),
      quality: this.calidadSeleccionada(),
    };

    const request$ =
      this.formatoSeleccionado() === 'mp3'
        ? this.downloadService.downloadMp3(payload)
        : this.downloadService.downloadVideo(payload);

    this.activeSubscription = request$.subscribe({
      next: (event: HttpEvent<Blob>) => {
        if (event.type === HttpEventType.DownloadProgress) {
          this.statusMessage.set('Transfiriendo archivo a tu dispositivo...');
          if (event.total) {
            const currentProgress = Math.round((event.loaded / event.total) * 100);
            this.progressPercent.set(currentProgress);
          }
        } else if (event.type === HttpEventType.Response) {
          const response = event as HttpResponse<Blob>;
          const filename = this.extractFilename(response.headers, this.formatoSeleccionado());

          if (response.body) {
            this.downloadFile(response.body, filename);
            this.mostrarNotificacion('¡Descarga completada con éxito!', 'success');
            this.urlVideo.set('');
            const urlControl = form?.controls['urlVideo'];
            urlControl?.markAsPristine();
            urlControl?.markAsUntouched();
          }
          this.finalizarCarga();
        }
      },
      error: (err: unknown) => {
        console.error(err);
        this.finalizarCarga();
        void this.extractErrorMessage(err).then((mensaje) => {
          this.mostrarNotificacion(mensaje, 'error');
        });
      },
    });
  }

  cancelar() {
    if (!this.isLoading()) return;
    this.activeSubscription?.unsubscribe();
    this.finalizarCarga();
    this.mostrarNotificacion('Descarga cancelada.', 'neutral');
  }

  cerrarToast() {
    this.clearToastTimer();
    this.toast.set(null);
  }

  private finalizarCarga() {
    this.activeSubscription = null;
    this.isLoading.set(false);
    this.progressPercent.set(0);
  }

  private async extractErrorMessage(err: unknown): Promise<string> {
    if (!(err instanceof HttpErrorResponse)) {
      return 'Error al procesar la conversión del enlace.';
    }

    if (err.status === 0) {
      return 'No se pudo conectar con el servidor. Verifica tu conexión o inténtalo más tarde.';
    }

    let backendMessage: string | null = null;

    if (err.error instanceof Blob) {
      try {
        const text = await err.error.text();
        backendMessage = this.parseBackendMessage(text);
      } catch {
        backendMessage = null;
      }
    } else if (typeof err.error === 'string') {
      backendMessage = this.parseBackendMessage(err.error);
    } else if (err.error && typeof err.error === 'object' && 'message' in err.error) {
      backendMessage = this.normalizeMessageField(
        (err.error as { message?: unknown }).message,
      );
    }

    if (backendMessage) {
      return backendMessage;
    }

    switch (err.status) {
      case 400:
        return 'El enlace o los parámetros seleccionados no son válidos.';
      case 408:
        return 'Tiempo de espera agotado al procesar el video.';
      case 413:
        return 'El archivo supera el tamaño máximo permitido por el servidor.';
      case 429:
        return 'Has realizado demasiadas solicitudes. Espera un minuto e intenta de nuevo.';
      case 503:
        return 'El servidor está procesando demasiadas descargas simultáneas. Intenta en unos segundos.';
      default:
        return 'Error al procesar la conversión del enlace.';
    }
  }

  private parseBackendMessage(rawText: string): string | null {
    try {
      const parsed = JSON.parse(rawText) as { message?: unknown };
      return this.normalizeMessageField(parsed.message);
    } catch {
      return null;
    }
  }

  private normalizeMessageField(message: unknown): string | null {
    if (typeof message === 'string' && message.trim().length > 0) {
      return message.trim();
    }
    if (Array.isArray(message)) {
      const parts = message.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      );
      return parts.length > 0 ? parts.join('. ') : null;
    }
    return null;
  }

  private extractFilename(headers: HttpHeaders, extension: 'mp3' | 'mp4'): string {
    const xFilename = headers.get('X-Filename');
    if (xFilename) {
      try {
        const decoded = decodeURIComponent(xFilename).trim();
        if (decoded) return decoded;
      } catch {
        // Intentar respaldo con Content-Disposition
      }
    }

    const contentDisposition = headers.get('Content-Disposition');
    if (contentDisposition) {
      const rfc5987Match = contentDisposition.match(/filename\*=UTF-8''([^;\n]+)/i);
      if (rfc5987Match?.[1]) {
        try {
          const decoded = decodeURIComponent(rfc5987Match[1].trim());
          if (decoded) return decoded;
        } catch {
          // Intentar fallback ASCII
        }
      }

      const asciiMatch = contentDisposition.match(/filename="([^"]+)"/i);
      if (asciiMatch?.[1]?.trim()) {
        return asciiMatch[1].trim();
      }
    }

    return `archivo_${Date.now()}.${extension}`;
  }

  private downloadFile(blob: Blob, filename: string) {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }

  private mostrarNotificacion(message: string, type: ToastState['type']) {
    this.clearToastTimer();
    this.toast.set({ message, type });
    const duration = type === 'error' ? 6000 : 4000;
    this.toastTimeoutId = setTimeout(() => {
      this.toast.set(null);
      this.toastTimeoutId = null;
    }, duration);
  }

  private clearToastTimer() {
    if (this.toastTimeoutId !== null) {
      clearTimeout(this.toastTimeoutId);
      this.toastTimeoutId = null;
    }
  }
}
