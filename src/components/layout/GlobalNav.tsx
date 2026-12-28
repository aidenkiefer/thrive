'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { ThemeToggle } from '@/components/ui/ThemeToggle'

import { giveLink, navLinks, visitLink } from './nav-links'

export function GlobalNav() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const pathname = usePathname()
  const homeLinkRef = useRef<HTMLAnchorElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const mobileDialogRef = useRef<HTMLDialogElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const lastMobileLinkRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    mobileDialogRef.current?.close()
  }, [pathname])

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1280px)')
    function onChange(event: MediaQueryListEvent) {
      if (event.matches && mobileDialogRef.current?.open) {
        mobileDialogRef.current.close()
        homeLinkRef.current?.focus({ preventScroll: true })
      }
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  function openMobileMenu() {
    const dialog = mobileDialogRef.current
    if (!dialog || dialog.open) return

    // Ensure native dialog dismissal returns focus to the trigger after a pointer click, too.
    menuTriggerRef.current?.focus({ preventScroll: true })
    dialog.showModal()
    setMobileOpen(true)
  }

  function closeMobileMenu() {
    mobileDialogRef.current?.close()
  }

  function wrapMobileFocus(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return

    if (event.shiftKey && event.target === closeButtonRef.current) {
      event.preventDefault()
      lastMobileLinkRef.current?.focus()
    } else if (!event.shiftKey && event.target === lastMobileLinkRef.current) {
      event.preventDefault()
      closeButtonRef.current?.focus()
    }
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)

  const linkClass = (href: string) =>
    `relative inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 after:pointer-events-none after:absolute after:inset-x-2 after:bottom-1.5 after:h-0.5 after:origin-left after:rounded-full after:bg-accent-400 after:transition-transform after:duration-300 motion-reduce:after:transition-none ${
      isActive(href)
        ? 'text-accent-300 after:scale-x-100'
        : 'text-white/90 after:scale-x-0 hover:text-white hover:after:scale-x-100'
    }`

  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,box-shadow] duration-300 ${
        scrolled || mobileOpen
          ? 'bg-brand-800/95 shadow-[0_8px_24px_-12px_rgb(10_27_39/0.5)] backdrop-blur-md'
          : 'bg-brand-800'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-content items-center justify-between gap-4 px-4 sm:px-6 xl:h-[72px]">
        <Link
          href="/"
          ref={homeLinkRef}
          aria-label="Thrive Vineyard Church home"
          className="flex shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-4 focus-visible:ring-offset-brand-800"
        >
          <Image
            src="/images/brand/thrive-wordmark-white.webp"
            alt="Thrive Vineyard Church"
            width={1411}
            height={202}
            priority
            className="h-6 w-auto sm:h-7 xl:h-8"
          />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main navigation">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={linkClass(link.href)}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="hidden items-center gap-2 xl:flex">
          <ThemeToggle />
          <Link
            href={giveLink.href}
            aria-current={isActive(giveLink.href) ? 'page' : undefined}
            className="whitespace-nowrap rounded-full border border-white/25 px-4 py-2 text-sm font-medium text-white press hover:border-white/50 hover:bg-white/10"
          >
            {giveLink.label}
          </Link>
          <Link
            href={visitLink.href}
            aria-current={isActive(visitLink.href) ? 'page' : undefined}
            className="whitespace-nowrap rounded-full bg-accent-400 px-4 py-2 text-sm font-semibold text-brand-950 shadow-sm press hover:bg-accent-300"
          >
            {visitLink.label}
          </Link>
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-1 xl:hidden">
          <ThemeToggle />
          <button
            type="button"
            ref={menuTriggerRef}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-white focus-visible:outline focus-visible:outline-accent-300"
            onClick={openMobileMenu}
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </div>

      <dialog
        ref={mobileDialogRef}
        id="mobile-navigation"
        aria-labelledby="mobile-navigation-title"
        onClose={(event) => {
          if (!event.currentTarget.open) setMobileOpen(false)
        }}
        onKeyDown={wrapMobileFocus}
        className="drawer-in fixed inset-x-0 bottom-auto top-0 m-0 max-h-[100dvh] w-full max-w-none overflow-hidden bg-brand-800 p-0 text-white backdrop:bg-brand-950/70 xl:hidden"
      >
        <div className="flex max-h-[100dvh] flex-col">
          <div className="flex min-h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
            <h2 id="mobile-navigation-title" className="text-lg font-semibold">Menu</h2>
            <button
              type="button"
              ref={closeButtonRef}
              onClick={closeMobileMenu}
              aria-label="Close menu"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-md focus-visible:outline focus-visible:outline-accent-300"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <nav className="flex min-h-0 flex-col overflow-y-auto overscroll-contain px-4 py-4" aria-label="Mobile navigation">
            <Link
              href={visitLink.href}
              aria-current={isActive(visitLink.href) ? 'page' : undefined}
              onNavigate={closeMobileMenu}
              className="mb-2 flex min-h-11 shrink-0 items-center justify-center rounded-full bg-accent-400 px-4 text-base font-semibold text-brand-950 focus-visible:outline focus-visible:outline-accent-300"
            >
              {visitLink.label}
            </Link>
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={`flex min-h-12 shrink-0 items-center border-b border-white/10 text-base font-medium transition-colors focus-visible:outline focus-visible:outline-accent-300 focus-visible:outline-offset-[-2px] ${
                  isActive(link.href) ? 'text-accent-300' : 'text-white hover:text-accent-300'
                }`}
                onNavigate={closeMobileMenu}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={giveLink.href}
              ref={lastMobileLinkRef}
              aria-current={isActive(giveLink.href) ? 'page' : undefined}
              onNavigate={closeMobileMenu}
              className="mt-4 flex min-h-11 shrink-0 items-center justify-center rounded-full border border-white/30 px-4 text-base font-medium text-white focus-visible:outline focus-visible:outline-accent-300"
            >
              {giveLink.label}
            </Link>
          </nav>
        </div>
      </dialog>
    </header>
  )
}
