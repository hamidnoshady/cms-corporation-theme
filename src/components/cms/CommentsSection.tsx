import { MessageSquare, Star } from 'lucide-react';
import { formatDate, formatNumber } from '@eshobe/site-runtime';
import type { CommentDoc, Locale, SiteDescriptor } from '@/lib/cms/types';
import { getDict } from '@/lib/i18n/dict';
import { RichText } from '@/components/blocks/RichText';
import { GsapSection } from '@/components/motion/GsapMotion';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

function parentIdOf(comment: CommentDoc): string | null {
  if (!comment.parent) return null;
  return typeof comment.parent === 'string' ? comment.parent : (comment.parent.id ?? null);
}

function CommentCard({
  comment,
  replies,
  site,
  locale,
  depth = 0,
}: {
  comment: CommentDoc;
  replies: CommentDoc[];
  site: SiteDescriptor;
  locale: Locale;
  depth?: number;
}) {
  const t = getDict(locale);
  const dateSource = comment.submittedAt ?? comment.createdAt;
  const formattedDate =
    dateSource && Number.isFinite(Date.parse(dateSource)) ? formatDate(dateSource, locale) : null;
  const rating =
    comment.commentType === 'review' &&
    typeof comment.rating === 'number' &&
    Number.isFinite(comment.rating) &&
    comment.rating >= 0 &&
    comment.rating <= 5
      ? comment.rating
      : null;

  return (
    <div className={depth > 0 ? 'ms-6 border-s border-[var(--border)] ps-4' : ''}>
      <Card data-gsap-item>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-medium text-[var(--foreground)]">
              {comment.authorName || '—'}
            </span>
            {formattedDate && (
              <time className="t-caption text-[var(--muted)]" dateTime={dateSource}>
                · {formattedDate}
              </time>
            )}
          </div>
          <div className="flex items-center gap-2">
            {comment.commentType === 'review' && <Badge variant="outline">{t.reviewBadge}</Badge>}
            {rating !== null && (
              <span
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--foreground)]"
                aria-label={`${formatNumber(rating, locale)} / ${formatNumber(5, locale)}`}
              >
                <Star size={14} strokeWidth={1.5} className="fill-current" aria-hidden="true" />
                {formatNumber(rating, locale)} / {formatNumber(5, locale)}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="t-body-sm text-[var(--foreground-body)]">
            <RichText data={comment.body} site={site} locale={locale} />
          </div>
        </CardContent>
      </Card>
      {replies.length > 0 && (
        <div className="mt-3 space-y-3">
          {replies.map((reply) => (
            <CommentCard
              key={reply.id}
              comment={reply}
              replies={[]}
              site={site}
              locale={locale}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CommentsSection({
  comments,
  site,
  locale,
}: {
  comments: CommentDoc[];
  site: SiteDescriptor;
  locale: Locale;
}) {
  const t = getDict(locale);
  const approved = comments.filter((c) => c.status === 'approved');
  if (approved.length === 0) return null;

  const byParent = new Map<string, CommentDoc[]>();
  const roots: CommentDoc[] = [];
  for (const comment of approved) {
    const pid = parentIdOf(comment);
    if (pid) {
      const list = byParent.get(pid) ?? [];
      list.push(comment);
      byParent.set(pid, list);
    } else {
      roots.push(comment);
    }
  }

  return (
    <GsapSection className="block-section">
      <div className="page-shell max-w-3xl">
        <Separator className="mb-10" />
        <div className="mb-6 flex items-center gap-2.5" data-gsap="section-heading">
          <MessageSquare
            size={20}
            strokeWidth={1.5}
            className="text-[var(--muted)]"
            aria-hidden="true"
          />
          <h2 className="t-h2">
            {t.commentsTitle} ({formatNumber(approved.length, locale)})
          </h2>
        </div>
        <div className="space-y-4">
          {roots.map((comment) => (
            <CommentCard
              key={comment.id}
              comment={comment}
              replies={byParent.get(comment.id) ?? []}
              site={site}
              locale={locale}
            />
          ))}
        </div>
      </div>
    </GsapSection>
  );
}
