"use client";

import { useId, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, ListChecks, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { builderSteps } from '../../lib/builderSteps';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { propertyContainsUrl } from '../../lib/revampState';
import { ActionBody } from './PageReviewActions';
import { usablePageAssessment } from './PageReviewAssessment';
import { usablePageActivity, usableConfirmedChangeActivity } from './PageSearchActivity';

const priorities = { first: 'Do first', next: 'Do next', optional: 'Optional' };
const statuses = ['todo', 'needs_review', 'done', 'dismissed'];
const actionTypes = ['heading', 'content', 'internal_link', 'technical', 'metadata', 'check'];
const isText = value => typeof value === 'string';
const safeUrl = value => { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; } catch { return false; } };

// Fail closed if the saved response belongs to a different page or website version.
export function usableSavedPagePlan(plan, scope) {
  if (!plan || !isText(plan.id) || !plan.id || !Number.isInteger(plan.revision) || plan.revision < 1 || !isText(plan.updatedAt) || !Number.isFinite(Date.parse(plan.updatedAt)) ||
    !usablePageAssessment(plan.review) || !(plan.review.provenance?.reviewVersion === 'follow_up_1' ? typeof plan.followUp?.cycleId === 'string' && typeof plan.followUp?.decisionId === 'string' && usableConfirmedChangeActivity(plan.review, scope) : usablePageActivity({ success: true, evidence: plan.review.evidence, provenance: plan.review.provenance }, scope)) ||
    plan.review.currentPage?.url !== scope.pageUrl || !Array.isArray(plan.tasks) || new Set(plan.tasks.map(task => task?.id)).size !== plan.tasks.length) return false;
  return plan.tasks.every(task => {
    const item = task?.recommendation;
    if (!task || !isText(task.id) || !task.id || !statuses.includes(task.status) || !Object.hasOwn(priorities, task.priority) ||
      !item || !actionTypes.includes(item.type) || !['label', 'location', 'reason', 'instruction', 'currentQuote', 'supportingQuote'].every(key => isText(item[key])) ||
      !item.label.trim() || !item.instruction.trim() || (item.proposedText !== null && !isText(item.proposedText)) || !Array.isArray(item.evidenceIds) ||
      !Array.isArray(task.facts) || !task.facts.every(fact => fact && ['id', 'label', 'text'].every(key => isText(fact[key]))) ||
      !Array.isArray(task.sources) || !task.sources.every(source => source && isText(source.id) && isText(source.title) && safeUrl(source.url))) return false;
    if (task.draft != null && (!isText(task.draft.title) || !isText(task.draft.description))) return false;
    if (item.targetUrl !== null && (!safeUrl(item.targetUrl) || !propertyContainsUrl(scope.property, item.targetUrl) || new URL(item.targetUrl).origin !== new URL(scope.pageUrl).origin)) return false;
    const knownIds = new Set([...task.facts, ...task.sources].map(source => source.id));
    return item.evidenceIds.length > 0 && item.evidenceIds.every(id => knownIds.has(id));
  });
}

export function isPublishedTask(task, pageUrl) {
  const publication = task?.publication;
  return task?.status === 'done' && publication?.confirmationMethod === 'user-confirmed' && publication.changeType === 'page_content' &&
    publication.pageUrl === pageUrl && typeof publication.implementationId === 'string' && Boolean(publication.implementationId) &&
    typeof publication.implementedAt === 'string' && Number.isFinite(Date.parse(publication.implementedAt));
}

export function isSelectableEdit(task, pageUrl) {
  return task && ['todo', 'done'].includes(task.status) && ['heading', 'content', 'internal_link', 'technical', 'metadata'].includes(task.recommendation?.type) && !isPublishedTask(task, pageUrl);
}

function TaskControls({ task, pageUrl, busy, onStatus, selected, onTogglePublished, tracking }) {
  const id = useId();
  if (tracking || isPublishedTask(task, pageUrl)) return null;
  const closed = ['done', 'dismissed'].includes(task.status);
  return <div className="space-y-3 border-t pt-4">
    {isSelectableEdit(task, pageUrl) && <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950/20"><Checkbox id={id} checked={selected} disabled={busy || !onTogglePublished} onCheckedChange={checked => onTogglePublished?.(task.id, checked === true)} /><Label htmlFor={id} className="leading-5">I published this edit</Label></div>}
    <div className="flex flex-wrap gap-2">
      {closed ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus(task.id, 'todo')}>Reopen task</Button> : <>
        {task.status === 'needs_review' && <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus(task.id, 'todo')}>This still applies</Button>}
        {task.status === 'todo' && task.recommendation.type === 'check' && <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus(task.id, 'done')}><CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />Mark check complete</Button>}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStatus(task.id, 'dismissed')}>Dismiss</Button>
      </>}
    </div>
  </div>;
}

const copyText = async (value, field) => {
  try { await navigator.clipboard.writeText(value); toast.success(`${field} copied`); }
  catch { toast.error('Copy failed. You can select and copy the wording yourself.'); }
};

// Opens the mentor with a question about this exact step already typed in.
function askMentor(label) {
  try { sessionStorage.setItem('mentorPrefill', `I need help with this step: "${label}". Can you walk me through it?`.slice(0, 500)); } catch { /* The mentor still opens. */ }
  window.dispatchEvent(new Event('openChatAssistant'));
}

function WordingBox({ label, value, name }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-4">
    <div className="min-w-0 flex-1 basis-64"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 whitespace-pre-wrap break-words text-base font-semibold leading-snug">{value}</p></div>
    <Button variant="outline" className="h-11 shrink-0" aria-label={`Copy ${label.toLowerCase()} for ${name}`} onClick={() => copyText(value, label)}><Copy className="mr-2 h-4 w-4" aria-hidden="true" />Copy</Button>
  </div>;
}

// One step at a time: what to change, the wording to paste, and one button to finish.
function FocusTask({ task, pageUrl, step, total, platform, busy, onStatus, onTogglePublished, onSkip }) {
  const item = task.recommendation;
  const editable = isSelectableEdit(task, pageUrl);
  const how = builderSteps(platform, item.type, { location: item.location, hasWording: Boolean(item.proposedText) });
  return <article aria-label={item.label} className="space-y-5 rounded-xl border border-emerald-300 bg-background/80 p-5 md:p-6 dark:border-emerald-800">
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Step {step} of {total}{task.priority === 'optional' ? ' · Optional' : ''}</p>
      <h3 className="mt-2 text-xl font-semibold">{item.label}</h3>
      <p className="mt-2 text-base leading-relaxed">{item.instruction}</p>
      {item.location && <p className="mt-2 text-sm text-muted-foreground">Where: {item.location}</p>}
    </div>
    {item.proposedText && <WordingBox label="New wording" value={item.proposedText} name={item.label} />}
    {item.type === 'metadata' && task.draft && <div className="space-y-3">{[['title', 'Suggested title'], ['description', 'Suggested description']].map(([field, label]) => task.draft[field] ? <WordingBox key={field} label={label} value={task.draft[field]} name={item.label} /> : null)}</div>}
    {item.targetUrl && <p className="text-sm">Link to this page: <a href={item.targetUrl} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{item.targetUrl}<ExternalLink className="ml-1 inline h-3 w-3" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></p>}
    {item.reason && <p className="text-sm leading-relaxed text-muted-foreground"><span className="font-semibold text-foreground">Why: </span>{item.reason}</p>}
    <div className="flex flex-wrap items-center gap-3">
      {editable ? <button type="button" role="checkbox" aria-checked={false} disabled={busy || !onTogglePublished} onClick={() => onTogglePublished?.(task.id, true)} className="inline-flex h-12 items-center rounded-lg bg-emerald-600 px-6 text-base font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50"><CheckCircle2 className="mr-2 h-5 w-5" aria-hidden="true" />I published this edit</button>
        : <Button className="h-12 px-6 text-base" disabled={busy} onClick={() => onStatus(task.id, 'done')}><CheckCircle2 className="mr-2 h-5 w-5" aria-hidden="true" />Mark check complete</Button>}
      {total > 1 && <Button variant="outline" className="h-12" disabled={busy} onClick={() => onSkip(task.id)}>Skip for now</Button>}
    </div>
    <div className="space-y-3 border-t pt-4 text-sm">
      {editable && <details><summary className="cursor-pointer font-medium text-emerald-700 dark:text-emerald-300">Show me how{how.name ? ` in ${how.name}` : ''}</summary><ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed">{how.steps.map(step => <li key={step}>{step}</li>)}</ol>{how.name && <p className="mt-3 text-xs text-muted-foreground">{how.name} sometimes renames its menus. If yours looks different, ask the mentor below.</p>}</details>}
      {item.currentQuote && <details><summary className="cursor-pointer font-medium">See what is there now</summary><blockquote className="mt-3 whitespace-pre-wrap break-words rounded-lg border bg-background/50 p-3 leading-relaxed">{item.currentQuote}</blockquote></details>}
      <button type="button" onClick={() => askMentor(item.label)} className="flex min-h-11 items-center gap-2 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-300"><MessageCircle className="h-4 w-4" aria-hidden="true" />Stuck? Ask the mentor about this step</button>
      <Button size="sm" variant="ghost" className="px-0 text-muted-foreground" disabled={busy} onClick={() => onStatus(task.id, 'dismissed')}>Dismiss this step</Button>
    </div>
  </article>;
}

function MarkedTask({ task, busy, onTogglePublished }) {
  const id = useId();
  return <article aria-label={task.recommendation.label} className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950/20">
    <Checkbox id={id} checked disabled={busy || !onTogglePublished} onCheckedChange={checked => onTogglePublished?.(task.id, checked === true)} />
    <div className="min-w-0"><p className="break-words text-sm font-medium">{task.recommendation.label}</p><Label htmlFor={id} className="text-xs font-normal text-muted-foreground">I published this edit</Label></div>
  </article>;
}

function SavedTask({ task, pageUrl, index, expanded = false, busy, onStatus, selected, onTogglePublished, tracking }) {
  const item = task.recommendation;
  const earlier = task.status === 'needs_review';
  const closed = ['done', 'dismissed'].includes(task.status);
  const published = isPublishedTask(task, pageUrl);
  const copyDraft = async (value, field) => {
    try { await navigator.clipboard.writeText(value); toast.success(`${field} copied`); }
    catch { toast.error('Copy failed. You can select and copy the wording yourself.'); }
  };
  return <article aria-label={item.label} className={`overflow-hidden rounded-xl border bg-background/80 ${earlier ? 'border-amber-300 dark:border-amber-800' : selected ? 'border-emerald-400 dark:border-emerald-700' : task.priority === 'first' && !closed && !tracking ? 'border-violet-300 dark:border-violet-700' : ''}`}>
    <details className="p-4 md:p-5" open={expanded && !tracking || undefined}>
      <summary className="cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={`text-xs font-semibold uppercase tracking-wide ${published ? 'text-emerald-800 dark:text-emerald-200' : earlier ? 'text-amber-800 dark:text-amber-200' : 'text-muted-foreground'}`}>{published ? 'Published' : closed ? task.status === 'done' ? 'Checklist complete' : 'Dismissed' : earlier ? 'Check before using' : priorities[task.priority]}</span>
        <h3 className="mt-1 text-base font-semibold md:text-lg">{index ? `${index}. ` : ''}{item.label}</h3>
      </summary>
      <div className="mt-4 space-y-4">
        {(earlier || task.retained) && <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">{earlier ? 'Your page changed. Check this earlier suggestion before using it.' : 'Saved from an earlier review. Check that it still fits.'}</p>}
        {published && <p className="text-xs text-muted-foreground">Publication confirmed {new Date(task.publication.implementedAt).toLocaleDateString()}.</p>}
        <ActionBody item={item} facts={task.facts} sources={task.sources} compact />
        {item.type === 'metadata' && task.draft && <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50 p-4 dark:border-violet-800 dark:bg-violet-950/20">{[['title', 'Suggested title'], ['description', 'Suggested description']].map(([field, label]) => <div key={field}><div className="mb-1 flex items-center justify-between gap-2"><p className="text-xs font-semibold">{label}</p><Button size="icon" variant="outline" className="h-8 w-8 shrink-0" aria-label={`Copy saved ${field} for ${item.label}`} onClick={() => copyDraft(task.draft[field], label)}><Copy className="h-4 w-4" aria-hidden="true" /></Button></div><p className="whitespace-pre-wrap break-words text-sm">{task.draft[field]}</p></div>)}</div>}
        <TaskControls task={task} pageUrl={pageUrl} busy={busy} onStatus={onStatus} selected={selected} onTogglePublished={onTogglePublished} tracking={tracking} />
      </div>
    </details>
  </article>;
}

export default function SavedPagePlan({ plan, busy, savingStatus, error, onStatus, onReload, selectedTaskIds = [], onTogglePublished, tracking = false, platform = '', onFinish = null }) {
  const [skipped, setSkipped] = useState([]);
  const pageUrl = plan.review.evidence.pageUrl;
  const current = plan.tasks.filter(task => task.status === 'todo');
  const earlier = plan.tasks.filter(task => task.status === 'needs_review');
  const history = plan.tasks.filter(task => ['done', 'dismissed'].includes(task.status));
  const renderTask = (task, index, expanded = false) => <SavedTask key={task.id} task={task} pageUrl={pageUrl} index={index} expanded={expanded} busy={busy} onStatus={onStatus} selected={selectedTaskIds.includes(task.id)} onTogglePublished={onTogglePublished} tracking={tracking} />;
  // Focus view: the next unfinished step leads; marked and skipped steps stay reachable below.
  const marked = current.filter(task => selectedTaskIds.includes(task.id));
  const queue = current.filter(task => !selectedTaskIds.includes(task.id) && !skipped.includes(task.id));
  const later = [...queue.slice(1), ...current.filter(task => skipped.includes(task.id) && !selectedTaskIds.includes(task.id))];
  const number = task => current.indexOf(task) + 1;
  const focusTasks = <>
    <div className="space-y-2" aria-hidden="true"><div className="flex gap-1.5">{current.map(task => <div key={task.id} className={`h-1.5 flex-1 rounded-full ${selectedTaskIds.includes(task.id) ? 'bg-emerald-500' : queue[0]?.id === task.id ? 'bg-emerald-300 dark:bg-emerald-700' : 'bg-muted'}`} />)}</div></div>
    <p className="text-sm text-muted-foreground">{marked.length} of {current.length} marked as published</p>
    {queue[0] && <FocusTask key={queue[0].id} task={queue[0]} pageUrl={pageUrl} step={number(queue[0])} total={current.length} platform={platform} busy={busy} onStatus={onStatus} onTogglePublished={onTogglePublished} onSkip={id => setSkipped(previous => [...previous, id])} />}
    {!queue[0] && marked.length > 0 && <div role="status" className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium dark:border-emerald-800 dark:bg-emerald-950/20"><p>Nice work. {onFinish ? 'One last step: confirm your edits are live so we can start watching this page.' : 'Press “Start tracking published edits” below to finish.'}</p>{onFinish && <Button className="min-h-11" disabled={busy} onClick={onFinish}>My edits are live. Finish</Button>}</div>}
    {marked.length > 0 && <div className="space-y-2"><h3 className="text-sm font-semibold">Marked as published</h3>{marked.map(task => <MarkedTask key={task.id} task={task} busy={busy} onTogglePublished={onTogglePublished} />)}</div>}
    {later.length > 0 && <div className="space-y-3"><h3 className="text-sm font-semibold">{queue[0] ? 'Coming up' : 'Skipped steps'}</h3>{later.map(task => renderTask(task, number(task)))}</div>}
  </>;
  const activeTasks = <>
    {current.length > 0 && (tracking ? <div className="space-y-3">{current.map((task, index) => renderTask(task, index + 1, index === 0))}</div> : focusTasks)}
    {/* Left over from an earlier review. Kept, but out of the way of the current steps. */}
    {earlier.length > 0 && <details className="rounded-lg border p-4"><summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-muted-foreground">Older suggestions ({earlier.length})</summary><div className="mt-3 space-y-3"><p className="text-sm text-muted-foreground">These came from an earlier review and may be out of date. You can ignore them, or open one and choose “This still applies”.</p>{earlier.map((task, index) => renderTask(task, current.length + index + 1))}</div></details>}
  </>;
  return <section aria-label="Saved page tasks" className="mb-6 space-y-4 rounded-xl border bg-card p-5 md:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><h2 id="page-tasks-heading" tabIndex={-1} className="flex items-center gap-2 text-xl font-semibold"><ListChecks className="h-5 w-5" aria-hidden="true" />{tracking ? current.length + earlier.length > 0 ? 'Saved ideas' : 'Your saved changes' : 'Your next changes'}</h2><span className="text-xs text-muted-foreground">{current.length + earlier.length} remaining · Saved</span></div>
    {!tracking && current.length > 0 && <p className="text-sm text-muted-foreground">One step at a time. Make the change on your website, then mark it as published.</p>}
    {error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{error}</p><Button size="sm" variant="outline" disabled={busy} onClick={onReload}>Reload saved tasks</Button></div>}
    {savingStatus && <p role="status" className="text-xs text-muted-foreground">Saving task status…</p>}
    {tracking && current.length + earlier.length > 0 ? <details><summary className="cursor-pointer text-sm font-medium">Other saved ideas ({current.length + earlier.length})</summary><div className="mt-4 space-y-3">{activeTasks}</div></details> : activeTasks}
    {!current.length && !earlier.length && !history.length && <p className="text-sm text-muted-foreground">No supported edit identified. See the analysis for what to check next.</p>}
    {history.length > 0 && <details className="border-t pt-3"><summary className="cursor-pointer text-sm font-medium">Completed and dismissed ({history.length})</summary><div className="mt-4 space-y-3">{history.map(task => renderTask(task))}</div></details>}
  </section>;
}
