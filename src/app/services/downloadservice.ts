import { HttpClient, HttpEvent } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { DownloadRequest, VideoPreview } from '../models/DownloadRequest';
import { environment } from '../../environments/environment';

interface YoutubeOEmbedResponse {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
}

@Injectable({
  providedIn: 'root',
})
export class Downloadservice {
  private http = inject(HttpClient);

  downloadMp3(req: DownloadRequest): Observable<HttpEvent<Blob>> {
    const url = `${environment.apiUrl}/downloads/mp3`;

    return this.http.post(url, req, {
      observe: 'events',
      reportProgress: true,
      responseType: 'blob',
    });
  }

  downloadVideo(req: DownloadRequest): Observable<HttpEvent<Blob>> {
    const url = `${environment.apiUrl}/downloads/video`;

    return this.http.post(url, req, {
      observe: 'events',
      reportProgress: true,
      responseType: 'blob',
    });
  }

  getYoutubePreview(canonicalYoutubeUrl: string): Observable<VideoPreview> {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalYoutubeUrl)}&format=json`;
    return this.http.get<YoutubeOEmbedResponse>(oembedUrl).pipe(
      map((res) => ({
        title: res.title?.trim() || 'Video de YouTube',
        authorName: res.author_name?.trim() || 'YouTube',
        thumbnailUrl: res.thumbnail_url || '',
      })),
    );
  }
}
