import { Routes } from '@angular/router';
import { SummarizerComponent } from './components/summarizer/summarizer.component';

export const routes: Routes = [
  { path: '', component: SummarizerComponent },
  { path: '**', redirectTo: '' }
];
