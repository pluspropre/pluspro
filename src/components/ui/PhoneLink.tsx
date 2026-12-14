'use client'

import { useSyncExternalStore, type ComponentProps } from 'react'
import { getAdvertisingPhone, getDefaultPhone, subscribeAdvertisingPhone, trackPhoneClick } from '@/lib/googleAds'

/** Render the real business number until Google supplies a forwarding number with consent. */
export function PhoneLink({
  children,
  iconOnly = false,
  numberFirst = false,
  onClick,
  ...props
}: Omit<ComponentProps<'a'>, 'href'> & { iconOnly?: boolean; numberFirst?: boolean }) {
  const phone = useSyncExternalStore(subscribeAdvertisingPhone, getAdvertisingPhone, getDefaultPhone)
  return (
    <a
      {...props}
      href={`tel:${phone.e164}`}
      aria-label={iconOnly ? `Appeler le ${phone.display}` : props['aria-label']}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) trackPhoneClick()
      }}
    >
      {!iconOnly && numberFirst ? phone.display : null}
      {children}
      {!iconOnly && !numberFirst ? phone.display : null}
    </a>
  )
}
