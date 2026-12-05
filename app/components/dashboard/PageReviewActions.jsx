"use client";

import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { propertyContainsUrl } from '../../lib/revampState';

const types = { heading: 'Heading', content: 'Page content', internal_link: 'Internal link', technical: 'Technical check', metadata: 'Title and description', check: 'Investigation' };
const bases = { observed_issue: 'Issue found in the evidence', opportunity: 'Opportunity to improve', needs_check: 'Needs your check' };
const benefits = { page_clarity: 'Helps visitors understand this page', search_relevance: 'Makes the page’s search relevance clearer', visitor_decision: 'Helps visitors decide what to do next', navigation: 'Helps visitors find the next useful page', index_access: 'Helps address Google’s access to this page', search_snippet: 'Makes the search title or description clearer', diagnosis: 'Helps identify what to check next' };

export function knownActionTarget(review, target) {
  if (!target || !propertyContainsUrl(review.evidence?.property, target)) return false;
  return [...(review.evidence.relatedPages || []), ...(review.diagnostics?.relatedPages || [])].some(page => page.pageUrl === target) ||
    (review.currentPage?.internalLinks || []).some(link => link.url === target);
}

export function usableRecommendations(review, knownIds) {
  const recommendations = review.analysis?.recommendations;
  if (typeof review.analysis?.pageGoal !== 'string' || !review.analysis.pageGoal.trim() || !Array.isArray(recommendations) || recommendations.length > (review.provenance?.reviewVersion >= 6 ? 6 : 3) ||
    (!recommendations.length && !['keep_current', 'collect_data'].includes(review.analysis.action))) return false;
  const primary = recommendations.filter(item => item?.significance === 'primary');
  const strategy = review.analysis.strategy;
  const focusCheck = strategy?.checks.find(check => check.area === strategy.focusArea);
  if (primary.length > 1 || (primary.length && recommendations[0] !== primary[0])) return false;
  if (['supported_issue', 'opportunity_to_test'].includes(strategy?.finding)) {
    const issue = strategy.finding === 'supported_issue';
    if (primary.length !== 1 || strategy.focusArea === 'none' || focusCheck?.status !== (issue ? 'issue' : 'opportunity') || primary[0].basis !== (issue ? 'observed_issue' : 'opportunity')) return false;
  }
  if (strategy?.finding === 'limited_findings' && (strategy.focusArea !== 'none' || primary.length)) return false;
  if (strategy?.finding === 'insufficient_evidence' && ((strategy.focusArea !== 'none' && focusCheck?.status !== 'unknown') ||
    (primary.length && (primary[0].type !== 'check' || primary[0].basis !== 'needs_check' || primary[0].benefit !== 'diagnosis')))) return false;
  return recommendations.every((item, index) => item && item.id === `action-${index + 1}` && Object.hasOwn(types, item.type) && Object.hasOwn(bases, item.basis) &&
    ['primary', 'supporting'].includes(item.significance) && Object.hasOwn(benefits, item.benefit) &&
    ['label', 'location', 'reason', 'instruction'].every(key => typeof item[key] === 'string' && item[key].trim()) &&
    ['currentQuote', 'supportingQuote'].every(key => typeof item[key] === 'string') &&
    (item.proposedText === null || typeof item.proposedText === 'string') &&
    (item.targetUrl === null || (item.type === 'internal_link' && knownActionTarget(review, item.targetUrl))) &&
    Array.isArray(item.evidenceIds) && item.evidenceIds.length > 0 && item.evidenceIds.every(id => knownIds.has(id)));
}

// Saved evidence can contain raw page data. Show the readable part only.
const readableFact = text => {
  const raw = text.search(/\[\s*\{\s*"|\{\s*"/);
  const plain = (raw >= 0 ? text.slice(0, raw) : text).trim();
  return plain.length > 400 ? `${plain.slice(0, 400).trimEnd()}…` : plain;
};

export function ActionBody({ item, facts, sources, compact = false }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(item.proposedText); toast.success('Suggested wording copied'); }
    catch { toast.error('Copy failed. You can select and copy the wording yourself.'); }
  };
  const citedFacts = facts.filter(fact => item.evidenceIds.includes(fact.id));
  const citedSources = sources.filter(source => item.evidenceIds.includes(source.id));
  return <div className="space-y-4">
    <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{compact ? 'Where' : 'Where on this page'}</p><p className="mt-1 text-sm leading-relaxed">{item.location}</p></div>
    <p className="text-sm leading-relaxed">{item.instruction}</p>
    {(item.currentQuote || item.proposedText) && <div className={`grid gap-3 ${item.currentQuote && item.proposedText ? 'md:grid-cols-2' : ''}`}>
      {item.currentQuote && <div className="min-w-0 rounded-lg border border-sky-200 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-950/30"><p className="mb-2 text-xs font-semibold text-sky-900 dark:text-sky-200">Observed on your page</p><blockquote className="whitespace-pre-wrap break-words text-sm leading-relaxed text-sky-950 dark:text-sky-100">{item.currentQuote}</blockquote></div>}
      {item.proposedText && <div className="min-w-0 rounded-lg border border-violet-200 bg-violet-50 p-4 dark:border-violet-800 dark:bg-violet-950/30"><div className="mb-2 flex items-start justify-between gap-2"><p className="text-xs font-semibold text-violet-900 dark:text-violet-200">{compact ? 'Suggested wording' : 'Suggested wording · review before using'}</p><Button size="icon" variant="outline" className="h-8 w-8 shrink-0" aria-label={`Copy wording for ${item.label}`} onClick={copy}><Copy className="h-4 w-4" aria-hidden="true" /></Button></div><p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-violet-950 dark:text-violet-100">{item.proposedText}</p></div>}
    </div>}
    {item.targetUrl && <p className="text-sm">Link to this existing page: <a href={item.targetUrl} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{item.targetUrl}<ExternalLink className="ml-1 inline h-3 w-3" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></p>}
    <details className="border-t pt-3 text-sm"><summary className="cursor-pointer font-medium">Why this action?</summary><div className="mt-3 space-y-3"><p className="leading-relaxed">{item.reason}</p>
      {citedFacts.map(fact => ({ ...fact, text: readableFact(fact.text) })).filter(fact => fact.text).map(fact => <div key={fact.id} className="rounded-lg border bg-background/50 p-3"><p className="text-xs font-medium text-muted-foreground">{fact.label}</p><p className="mt-1 break-words text-xs leading-relaxed">{fact.text}</p></div>)}
      {citedSources.map(source => <a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer" className="block break-words text-xs underline underline-offset-4">{source.title}<span className="sr-only"> (opens in a new tab)</span></a>)}
    </div></details>
  </div>;
}

export default function PageReviewActions({ recommendations, facts, sources, finding }) {
  if (!recommendations.length) return null;
  const hasPrimary = recommendations.some(item => item.significance === 'primary');
  const rankLabel = item => item.significance === 'primary' ? finding === 'insufficient_evidence' ? 'Main check' : 'Main opportunity' : 'Small supporting improvement';
  return <div className="space-y-3" aria-label="Prioritized page actions">
    <p className="text-xs text-muted-foreground">{hasPrimary ? finding === 'insufficient_evidence' ? 'Start with this check to resolve the missing evidence before choosing a main improvement.' : 'Review the main opportunity first. Supporting changes have a smaller role.' : 'These are smaller improvements, not an identified main cause of search performance.'} All edits apply to the selected page.</p>
    {recommendations.map((item, index) => <article key={item.id} className={`overflow-hidden rounded-xl border bg-background/80 ${item.significance === 'primary' ? 'border-violet-300 dark:border-violet-700' : ''}`} aria-label={item.label}>
      {item.significance === 'primary' || (!hasPrimary && index === 0) ? <div className="space-y-4 p-4 md:p-5"><div><p className={`text-xs font-semibold uppercase tracking-wide ${item.significance === 'primary' ? 'text-violet-800 dark:text-violet-200' : 'text-muted-foreground'}`}>{rankLabel(item)} · {types[item.type]}</p><h3 className="mt-2 text-lg font-semibold">{item.label}</h3><p className="mt-2 text-sm">{benefits[item.benefit]}</p><p className="mt-2 text-xs text-muted-foreground">{bases[item.basis]}</p></div><ActionBody item={item} facts={facts} sources={sources} /></div>
        : <details className="p-4 md:p-5"><summary className="cursor-pointer font-semibold"><span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted-foreground">{rankLabel(item)}</span>{index + 1}. {item.label}<span className="mt-1 block text-xs font-normal text-muted-foreground">{benefits[item.benefit]}</span></summary><div className="mt-4"><p className="mb-3 text-xs text-muted-foreground">{types[item.type]} · {bases[item.basis]}</p><ActionBody item={item} facts={facts} sources={sources} /></div></details>}
    </article>)}
  </div>;
}
