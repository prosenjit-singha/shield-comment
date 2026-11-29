import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { toast } from '@/components/ui/toast'
import { useLanguage } from '@/hooks/use-language'
import type { ContentFn } from '@/lib/auth-errors'
import { billingSummaryQueryOptions, planBanner, type PlanBannerState } from '@/lib/billing-summary'
import { formatDhakaDayMonth } from '@/lib/data-deletion'
import { bnNumber, type Language } from '@/lib/language'

function bannerCopy(state: PlanBannerState, content: ContentFn, language: Language): { title: string; body: string } {
  switch (state.kind) {
    case 'trial':
      return {
        title: state.endsToday
          ? content('Trial ends today', 'ট্রায়াল আজ শেষ হবে')
          : content(
              `Trial ends in ${state.daysLeft} ${state.daysLeft === 1 ? 'day' : 'days'}`,
              `ট্রায়াল শেষ হবে ${bnNumber(state.daysLeft)} দিনে`,
            ),
        body: content(
          'After that, moderation pauses until you choose a plan.',
          'এরপর প্ল্যান বেছে না নেওয়া পর্যন্ত মডারেশন বন্ধ থাকবে।',
        ),
      }
    case 'paused':
      return {
        title: content('Moderation paused: choose a plan', 'মডারেশন বন্ধ আছে: একটি প্ল্যান বেছে নিন'),
        body: content(
          'New comments aren’t checked. Your comments stay visible and your Pages stay connected.',
          'নতুন কমেন্ট যাচাই করা হচ্ছে না। আপনার কমেন্টগুলো দেখা যাবে এবং পেজগুলো কানেক্টেড থাকবে।',
        ),
      }
    case 'limit_reached': {
      const title = content('Comment limit reached', 'কমেন্টের সীমা শেষ')
      if (state.trial) {
        return {
          title,
          body: content(
            'You’ve used all the comments in your trial. New comments aren’t checked until you choose a plan.',
            'ট্রায়ালের সব কমেন্ট ব্যবহার হয়ে গেছে। প্ল্যান বেছে না নেওয়া পর্যন্ত নতুন কমেন্ট যাচাই করা হবে না।',
          ),
        }
      }
      if (state.resetsAt) {
        const date = formatDhakaDayMonth(state.resetsAt, language)
        return {
          title,
          body: content(
            `New comments aren’t checked until your limit resets on ${date}.`,
            `${date} সীমা রিসেট না হওয়া পর্যন্ত নতুন কমেন্ট যাচাই করা হবে না।`,
          ),
        }
      }
      return {
        title,
        body: content(
          'New comments aren’t checked until your limit resets.',
          'সীমা রিসেট না হওয়া পর্যন্ত নতুন কমেন্ট যাচাই করা হবে না।',
        ),
      }
    }
  }
}

/**
 * Plan status toast (top centre, never auto-closes) from the `_app` shell. Dismissing it hides it until the
 * next page reload. Plan status banner in the `_app` shell (PW-T8, plan §3.7, PW-D9): "Trial ends in N days" while on
 * the sign-up trial, "Moderation paused: choose a plan" without a live plan, "Comment limit reached"
 * when the wallet is used up. Read from the workspace billing summary; nothing shows while it loads,
 * when it fails, or for a paid plan with comments left (it never blocks the shell). M8-T11: an account
 * that never paid (no plan yet, or on a trial) gets "See plans" → `/plans` (trial by choice, D11); a paid
 * plan that ended or ran out of comments gets "Go to billing" → `/billing` (renew or upgrade there).
 */
// Per page load: once dismissed, the toast stays hidden across route changes until the next reload.
let dismissed = false
let toastId: string | null = null

/** Tests only: start as if the page was just reloaded. */
export function resetPlanToast() {
  dismissed = false
  toastId = null
}

export function PlanStatusBanner({ workspaceId }: { workspaceId: string }) {
  const { content, language } = useLanguage()
  const navigate = useNavigate()
  const summary = useQuery(billingSummaryQueryOptions(workspaceId))

  const state = summary.data ? planBanner(summary.data) : null
  const copy = state ? bannerCopy(state, content, language) : null
  const neverPaid = summary.data?.status === 'NONE' || summary.data?.status === 'TRIALING'
  const actionLabel = neverPaid ? content('See plans', 'প্ল্যান দেখুন') : content('Go to billing', 'বিলিংয়ে যান')
  const closeLabel = content('Dismiss', 'বন্ধ করুন')

  useEffect(() => {
    if (!state || !copy || dismissed) return
    const options = {
      title: copy.title,
      description: copy.body,
      type: state.kind === 'trial' ? 'info' : 'warning',
      timeout: 0, // never auto-closes
      data: { closeLabel, kind: state.kind },
      actionProps: {
        children: actionLabel,
        onClick: () => {
          if (toastId) toast.close(toastId) // the user acted on it: same as dismissing
          void navigate({ to: neverPaid ? '/plans' : '/billing' })
        },
      },
    }
    if (toastId) {
      toast.update(toastId, options)
      return
    }
    const id: string = toast.add({
      ...options,
      onClose: () => {
        // Only a user close counts; the unmount cleanup below clears toastId first.
        if (toastId !== id) return
        dismissed = true
        toastId = null
      },
    })
    toastId = id
  }, [state?.kind, copy?.title, copy?.body, actionLabel, closeLabel, neverPaid, navigate]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the app shell (e.g. sign-out) removes the toast without counting it as dismissed.
  useEffect(
    () => () => {
      if (!toastId) return
      const id = toastId
      toastId = null
      toast.close(id)
    },
    [],
  )

  return null
}
