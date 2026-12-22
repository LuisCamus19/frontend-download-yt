import { TestBed } from '@angular/core/testing';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpEventType,
  HttpHeaders,
  HttpResponse,
} from '@angular/common/http';
import { Observable, of, Subject, throwError } from 'rxjs';
import { Converter } from './converter';
import { Downloadservice } from '../../services/downloadservice';

describe('Converter', () => {
  let downloadServiceSpy: jasmine.SpyObj<Downloadservice>;

  beforeEach(async () => {
    downloadServiceSpy = jasmine.createSpyObj<Downloadservice>('Downloadservice', [
      'downloadMp3',
      'downloadVideo',
      'getYoutubePreview',
    ]);
    downloadServiceSpy.getYoutubePreview.and.returnValue(
      of({
        title: 'Video de prueba',
        authorName: 'Canal Demo',
        thumbnailUrl: 'https://i.ytimg.com/vi/N4nb6-pHy6k/hqdefault.jpg',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [Converter],
      providers: [{ provide: Downloadservice, useValue: downloadServiceSpy }],
    }).compileComponents();
  });

  const waitForToast = async (component: Converter): Promise<void> => {
    const deadline = Date.now() + 500;
    while (component.toast() === null && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  };

  it('valida la URL igual que el backend (YouTube y X) y actualiza calidad al cambiar formato', () => {
    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;

    component.urlVideo.set('https://www.youtube.com/about');
    expect(component.isUrlValida()).toBeFalse();
    expect(component.plataformaDetectada()).toBeNull();

    component.urlVideo.set('https://www.youtube.com/watch?v=N4nb6-pHy6k');
    expect(component.isUrlValida()).toBeTrue();
    expect(component.plataformaDetectada()).toBe('youtube');

    component.urlVideo.set('https://x.com/usuario/status/1890123456789012345');
    expect(component.isUrlValida()).toBeTrue();
    expect(component.plataformaDetectada()).toBe('x');

    component.cambiarFormato('mp4');
    expect(component.calidadSeleccionada()).toBe('720');
    expect(component.opcionesCalidad().map((o) => o.value)).toEqual(['360', '720', '1080']);

    component.cambiarFormato('mp3');
    expect(component.calidadSeleccionada()).toBe('128');
  });

  it('extrae el mensaje real del backend cuando llega envuelto en un Blob de error', async () => {
    const errorBlob = new Blob(
      [JSON.stringify({ message: 'El archivo excede el tamaño máximo permitido (500M).' })],
      { type: 'application/json' },
    );
    const httpError = new HttpErrorResponse({
      status: 413,
      error: errorBlob,
    });
    downloadServiceSpy.downloadMp3.and.returnValue(throwError(() => httpError));

    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;
    component.urlVideo.set('https://www.youtube.com/watch?v=N4nb6-pHy6k');

    component.convertir();
    await waitForToast(component);

    expect(component.isLoading()).toBeFalse();
    expect(component.toast()).toEqual({
      message: 'El archivo excede el tamaño máximo permitido (500M).',
      type: 'error',
    });
  });

  it('muestra mensaje claro cuando el servidor está sin conexión (status 0)', async () => {
    const httpError = new HttpErrorResponse({ status: 0, error: null });
    downloadServiceSpy.downloadMp3.and.returnValue(throwError(() => httpError));

    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;
    component.urlVideo.set('https://www.youtube.com/watch?v=N4nb6-pHy6k');

    component.convertir();
    await waitForToast(component);

    expect(component.toast()).toEqual({
      message: 'No se pudo conectar con el servidor. Verifica tu conexión o inténtalo más tarde.',
      type: 'error',
    });
  });

  it('cancela la petición activa al pulsar cancelar y restaura el estado', () => {
    let unsubscribed = false;
    const stream$ = new Observable<HttpEvent<Blob>>((subscriber) => {
      subscriber.next({
        type: HttpEventType.DownloadProgress,
        loaded: 50,
        total: 100,
      });
      return () => {
        unsubscribed = true;
      };
    });
    downloadServiceSpy.downloadMp3.and.returnValue(stream$);

    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;
    component.urlVideo.set('https://www.youtube.com/watch?v=N4nb6-pHy6k');

    component.convertir();
    expect(component.isLoading()).toBeTrue();
    expect(component.progressPercent()).toBe(50);

    component.cancelar();
    expect(unsubscribed).toBeTrue();
    expect(component.isLoading()).toBeFalse();
    expect(component.progressPercent()).toBe(0);
    expect(component.toast()).toEqual({
      message: 'Descarga cancelada.',
      type: 'neutral',
    });
  });

  it('cancela la suscripción si el componente se destruye durante una descarga', () => {
    let unsubscribed = false;
    const subject = new Subject<HttpEvent<Blob>>();
    const tracked$ = new Observable<HttpEvent<Blob>>((subscriber) => {
      const sub = subject.subscribe(subscriber);
      return () => {
        unsubscribed = true;
        sub.unsubscribe();
      };
    });
    downloadServiceSpy.downloadMp3.and.returnValue(tracked$);

    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;
    component.urlVideo.set('https://www.youtube.com/watch?v=N4nb6-pHy6k');

    component.convertir();
    fixture.destroy();

    expect(unsubscribed).toBeTrue();
  });

  it('usa Content-Disposition RFC 5987 como respaldo y limpia el campo al enviar el formulario', () => {
    const headers = new HttpHeaders({
      'Content-Disposition':
        "attachment; filename=\"Canci_n.mp3\"; filename*=UTF-8''Canci%C3%B3n%20Final.mp3",
    });
    const fakeResponse = new HttpResponse<Blob>({
      status: 200,
      headers,
      body: new Blob(['audio-bytes'], { type: 'audio/mpeg' }),
    });
    downloadServiceSpy.downloadMp3.and.returnValue(of(fakeResponse));

    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;
    const downloadSpy = spyOn(
      component as unknown as { downloadFile: (blob: Blob, filename: string) => void },
      'downloadFile',
    );

    component.seleccionarCalidad('320');
    component.urlVideo.set('https://www.youtube.com/watch?v=N4nb6-pHy6k');
    fixture.detectChanges();

    const formEl = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    formEl.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(downloadSpy).toHaveBeenCalledWith(jasmine.any(Blob), 'Canción Final.mp3');
    expect(component.urlVideo()).toBe('');
    expect(component.calidadSeleccionada()).toBe('320');
    expect(component.toast()).toEqual({
      message: '¡Descarga completada con éxito!',
      type: 'success',
    });
  });

  it('carga la vista previa de YouTube vía oEmbed al pegar un enlace válido', async () => {
    const fixture = TestBed.createComponent(Converter);
    const component = fixture.componentInstance;

    component.urlVideo.set('https://youtu.be/N4nb6-pHy6k');
    fixture.detectChanges();

    const deadline = Date.now() + 800;
    while (component.videoPreview() === null && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }

    expect(downloadServiceSpy.getYoutubePreview).toHaveBeenCalledWith(
      'https://www.youtube.com/watch?v=N4nb6-pHy6k',
    );
    expect(component.videoPreview()?.title).toBe('Video de prueba');
  });
});
