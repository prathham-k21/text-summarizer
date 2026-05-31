import { Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SummarizerService } from '../../services/summarizer.service';
import { SummarizeResult } from '../../models/summarizer.model';
import { trigger, transition, style, animate, query, stagger } from '@angular/animations';

@Component({
  selector: 'app-summarizer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './summarizer.component.html',
  styleUrls: ['./summarizer.component.scss'],
  animations: [
    trigger('fadeIn', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(12px)' }),
        animate('350ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ]),
    trigger('listStagger', [
      transition('* => *', [
        query(':enter', [
          style({ opacity: 0, transform: 'translateX(-8px)' }),
          stagger(60, [animate('280ms ease-out', style({ opacity: 1, transform: 'translateX(0)' }))])
        ], { optional: true })
      ])
    ])
  ]
})
export class SummarizerComponent {
  inputText = '';
  numSentences = 3;
  method: 'tfidf' | 'frequency' | 'textrank' = 'textrank';

  isLoading = signal(false);
  error = signal<string | null>(null);
  result = signal<SummarizeResult | null>(null);
  copied = signal(false);
  activeTab = signal<'summary' | 'keywords' | 'entities' | 'readability' | 'stats'>('summary');
  detectedSentences = signal(20);

  wordCount = computed(() => this.inputText.trim().split(/\s+/).filter(w => w.length > 0).length);
  charCount = computed(() => this.inputText.length);
  maxSentences = computed(() => Math.max(1, Math.min(20, this.detectedSentences())));

  constructor(private summarizerService: SummarizerService) {}

  onSubmit(): void {
    if (!this.inputText.trim() || this.inputText.length < 100) return;
    this.numSentences = Math.min(this.numSentences, this.maxSentences());
    this.isLoading.set(true);
    this.error.set(null);
    this.result.set(null);

    this.summarizerService.summarize({
      text: this.inputText.trim(),
      numSentences: this.numSentences,
      method: this.method
    }).subscribe({
      next: data => {
        this.result.set(data);
        this.detectedSentences.set(data.stats.originalSentences);
        if (this.numSentences > data.stats.originalSentences)
          this.numSentences = data.stats.originalSentences;
        this.isLoading.set(false);
        this.activeTab.set('summary');
      },
      error: err => { this.error.set(err.message); this.isLoading.set(false); }
    });
  }

  copyToClipboard(): void {
    const summary = this.result()?.summary;
    if (!summary) return;
    navigator.clipboard.writeText(summary).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }

  clearAll(): void {
    this.inputText = '';
    this.numSentences = 3;
    this.detectedSentences.set(20);
    this.result.set(null);
    this.error.set(null);
  }

  loadSample(): void {
    this.inputText = `Artificial intelligence (AI) is transforming virtually every industry and aspect of modern life. From healthcare and finance to transportation and entertainment, AI-powered systems are automating complex tasks, enhancing human decision-making, and creating new possibilities that were once confined to science fiction.

Machine learning, a subset of AI, enables computers to learn from experience without being explicitly programmed. By processing vast amounts of data, machine learning algorithms can recognize patterns, make predictions, and improve their performance over time. Deep learning, a more advanced form of machine learning, uses neural networks with many layers to analyze data in increasingly abstract ways, enabling breakthroughs in image recognition, natural language processing, and speech synthesis.

Natural language processing (NLP) is one of the most rapidly advancing areas of AI research. NLP allows computers to understand, interpret, and generate human language in a way that is both meaningful and useful. Modern NLP systems can translate between languages, answer questions, summarize documents, and even engage in nuanced conversations. Large language models have demonstrated remarkable capabilities across a wide range of language tasks.

Despite its transformative potential, AI also raises important ethical, social, and economic questions. Concerns about bias in AI systems, privacy implications, job displacement, and the concentration of AI capabilities among a few large corporations have prompted calls for responsible AI development and governance. Researchers, policymakers, and civil society organizations are working to develop frameworks that ensure AI benefits humanity broadly while minimizing potential harms.

The future of AI remains both exciting and uncertain. As AI systems become more capable and autonomous, questions about their role in society, their alignment with human values, and the appropriate distribution of their benefits will become increasingly important. Building AI that is safe, fair, transparent, and beneficial for all people is the defining challenge of our technological era.`;
    this.detectedSentences.set(20);
  }

  getCompressionColor(ratio: number): string {
    if (ratio >= 70) return '#22c55e';
    if (ratio >= 40) return '#f59e0b';
    return '#3b82f6';
  }

  getEaseColor(ease: number): string {
    if (ease >= 70) return '#22c55e';
    if (ease >= 50) return '#f59e0b';
    return '#f87171';
  }

  hasEntities(res: SummarizeResult): boolean {
    const e = res.entities;
    return (e.people.length + e.places.length + e.organizations.length + e.numbers.length) > 0;
  }

  setTab(tab: 'summary' | 'keywords' | 'entities' | 'readability' | 'stats'): void {
    this.activeTab.set(tab);
  }
}
