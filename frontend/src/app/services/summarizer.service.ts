import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { SummarizeRequest, SummarizeResult, ApiResponse, TextStats } from '../models/summarizer.model';

@Injectable({ providedIn: 'root' })
export class SummarizerService {
  private readonly API_URL = 'http://localhost:3000/api';

  constructor(private http: HttpClient) {}

  summarize(payload: SummarizeRequest): Observable<SummarizeResult> {
    return this.http
      .post<ApiResponse<SummarizeResult>>(`${this.API_URL}/summarize`, payload)
      .pipe(map(res => res.data), catchError(this.handleError));
  }

  getStats(text: string): Observable<TextStats> {
    return this.http
      .post<ApiResponse<TextStats>>(`${this.API_URL}/summarize/stats`, { text })
      .pipe(map(res => res.data), catchError(this.handleError));
  }

  private handleError(err: HttpErrorResponse): Observable<never> {
    let message = 'Something went wrong. Please try again.';
    if (err.error?.error) message = err.error.error;
    else if (err.error?.errors?.length) message = err.error.errors.map((e: any) => e.message).join(', ');
    else if (err.status === 0) message = 'Cannot connect to the server. Make sure the backend is running on port 3000.';
    return throwError(() => new Error(message));
  }
}
