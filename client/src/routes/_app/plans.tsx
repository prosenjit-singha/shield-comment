import { createFileRoute, redirect } from '@tanstack/react-router'

/** `/plans` moved into `/billing` (its last section). Old links, bookmarks and the sign-up landing still work. */
export const Route = createFileRoute('/_app/plans')({
  beforeLoad: () => {
    throw redirect({ to: '/billing', hash: 'plans', replace: true })
  },
})
