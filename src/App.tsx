import { useState, useEffect, useRef, useCallback, createContext, useContext } from 'react'
import BookingPage from './BookingPage'
import AdminPage from './AdminPage'
import { PriceMenuList, usePriceMenu } from './PriceMenu'
import { formatNaira } from './data/services'
import { DEFAULT_HOMEPAGE_IMAGES } from './defaultHomepageImages'
import type { HomepageContentResponse, HomepageImages } from './types/homepage'
const LOGO_SRC = '/nail-resort-logo.webp'

// ── Theme context ─────────────────────────────────────────────────────────────
const ThemeCtx = createContext<{ dark: boolean; toggle: () => void }>({ dark: false, toggle: () => {} })
const useTheme = () => useContext(ThemeCtx)

// ── Hooks ─────────────────────────────────────────────────────────────────────
function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { el.classList.add('in'); obs.disconnect() } },
      { threshold: 0.08 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return ref
}

// ── Primitives ────────────────────────────────────────────────────────────────
function LazyImg({
  src,
  alt,
  className,
  style,
  fallbackSrc,
  eager = false,
}: {
  src: string
  alt: string
  className?: string
  style?: React.CSSProperties
  fallbackSrc?: string
  eager?: boolean
}) {
  const [err, setErr] = useState(false)
  const [useFallback, setUseFallback] = useState(false)
  useEffect(() => {
    setErr(false)
    setUseFallback(false)
  }, [src])
  if (err) return <div className={className} style={{ background: 'var(--blush)', ...style }} aria-label={alt} />
  const displaySrc = useFallback && fallbackSrc ? fallbackSrc : src
  return <img
    src={displaySrc}
    alt={alt}
    className={className}
    style={style}
    onError={() => {
      if (fallbackSrc && displaySrc !== fallbackSrc) setUseFallback(true)
      else setErr(true)
    }}
    loading={eager ? 'eager' : 'lazy'}
    fetchPriority={eager ? 'high' : 'auto'}
    decoding="async"
  />
}

function Eyebrow({ children, left }: { children: React.ReactNode; left?: boolean }) {
  return (
    <div className="flex items-center gap-3" style={{ justifyContent: left ? 'flex-start' : 'center', marginBottom: 16 }}>
      <div style={{ width: 28, height: 1, background: 'var(--gold)', flexShrink: 0 }} />
      <span className="eyebrow">{children}</span>
      <div style={{ width: 28, height: 1, background: 'var(--gold)', flexShrink: 0 }} />
    </div>
  )
}

function SectionTitle({ children, light, center = true }: { children: React.ReactNode; light?: boolean; center?: boolean }) {
  return (
    <h2 className="font-serif" style={{
      fontSize: 'clamp(1.9rem, 4vw, 3.1rem)',
      fontWeight: 600,
      color: light ? 'var(--bg)' : 'var(--ink)',
      lineHeight: 1.14,
      letterSpacing: '-0.01em',
      textAlign: center ? 'center' : 'left',
    }}>{children}</h2>
  )
}

// ── NAV ───────────────────────────────────────────────────────────────────────
const NAV = [
  { label: 'Home', target: 'Home' },
  { label: 'Services', target: 'Services' },
  { label: 'Lookbook', target: 'Gallery' },
  { label: 'About', target: 'About' },
]

function ThemeToggle() {
  const { dark, toggle } = useTheme()
  return (
    <button
      onClick={toggle}
      className="theme-toggle"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="theme-toggle-track" aria-hidden="true">
        <span className="theme-toggle-thumb">{dark ? '🌙' : '☀️'}</span>
      </span>
    </button>
  )
}

function BrandLogo({ className }: { className: string }) {
  return (
    <span className={`brand-logo ${className}`}>
      <img src={LOGO_SRC} alt="The Nail Resort logo" />
    </span>
  )
}

function Nav({ active, onNav }: { active: string; onNav: (id: string) => void }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', h, { passive: true })
    return () => window.removeEventListener('scroll', h)
  }, [])

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButtonRef.current?.focus()
      }
      if (event.key === 'Tab') {
        const focusable = menuRef.current?.querySelectorAll<HTMLElement>('button:not([tabindex="-1"]), a[href]')
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const go = (l: string) => { onNav(l); setOpen(false) }
  const closeMenu = () => {
    setOpen(false)
    window.requestAnimationFrame(() => menuButtonRef.current?.focus())
  }

  return (
    <>
      <header className={`luxury-nav ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="luxury-nav-inner section-inner">
        <button className="luxury-wordmark" onClick={() => go('Home')} aria-label="The Nail Resort - Home">
          <BrandLogo className="brand-logo-nav" />
        </button>

        <nav className="luxury-desktop-nav" aria-label="Primary navigation">
          {NAV.map(item => {
            const isActive = active === item.target || (item.target === 'Gallery' && active === 'Lookbook')
            return (
              <button
                key={item.label}
                onClick={() => go(item.target)}
                className={`luxury-nav-link ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="luxury-nav-actions">
          {!open && <ThemeToggle />}
          <button onClick={() => go('Booking')} className="luxury-book-button">
            Book Appointment
          </button>
          <button
            ref={menuButtonRef}
            className="luxury-menu-button"
            onClick={() => setOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={open}
            aria-controls="mobile-navigation"
          >
            <span>MENU</span>
            <span className="luxury-menu-icon" aria-hidden="true"><i /><i /></span>
          </button>
        </div>
        </div>
      </header>

      <div
        ref={menuRef}
        id="mobile-navigation"
        className={`luxury-mobile-menu ${open ? 'is-open' : ''}`}
        aria-hidden={!open}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        <div className="luxury-mobile-menu-header">
        <BrandLogo className="brand-logo-mobile" />
        {open && <ThemeToggle />}
        <button
          ref={closeButtonRef}
          className="luxury-mobile-close"
          onClick={closeMenu}
          aria-label="Close navigation menu"
        >
          CLOSE
        </button>
        </div>
        <nav className="luxury-mobile-nav" aria-label="Mobile navigation">
        {[...NAV, { label: 'Book Appointment', target: 'Booking' }].map((item, index) => (
          <button
            key={item.label}
            onClick={() => go(item.target)}
            className={item.target === 'Booking' ? 'luxury-mobile-book' : ''}
            style={{ animationDelay: `${100 + index * 70}ms` }}
            tabIndex={open ? 0 : -1}
          >
            <span>{item.label === 'Lookbook' ? 'LOOKBOOK' : item.label.toUpperCase()}</span>
            {item.target === 'Booking' && <small>APPOINTMENT</small>}
          </button>
        ))}
        </nav>
      </div>
    </>
  )
}

// ── HERO ──────────────────────────────────────────────────────────────────────
function Hero({
  onNav,
  image,
  fallbackImage,
}: {
  onNav: (id: string) => void
  image: string
  fallbackImage: string
}) {
  const heroRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!heroRef.current) return
    const hero = heroRef.current
    let frame = 0

    const updateScrollDepth = () => {
      frame = 0
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        hero.style.setProperty('--hero-scroll-progress', '0')
        hero.style.setProperty('--hero-media-y', '0px')
        hero.style.setProperty('--hero-copy-y', '0px')
        hero.style.setProperty('--hero-scale', '1')
        return
      }

      const rect = hero.getBoundingClientRect()
      const progress = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)))
      hero.style.setProperty('--hero-scroll-progress', progress.toFixed(3))
      hero.style.setProperty('--hero-media-y', `${Math.round(progress * 42)}px`)
      hero.style.setProperty('--hero-copy-y', `${Math.round(progress * -18)}px`)
      hero.style.setProperty('--hero-scale', `${1 + progress * 0.045}`)
    }

    const handleScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScrollDepth)
    }

    updateScrollDepth()
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleScroll)
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('resize', handleScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  const handleHeroMove = (event: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5
    event.currentTarget.style.setProperty('--hero-x', `${x * 10}px`)
    event.currentTarget.style.setProperty('--hero-y', `${y * 8}px`)
  }

  const resetHeroDepth = (event: React.MouseEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty('--hero-x', '0px')
    event.currentTarget.style.setProperty('--hero-y', '0px')
  }

  return (
    <section
      ref={heroRef}
      id="home"
      className="hero-editorial section-safe"
      onMouseMove={handleHeroMove}
      onMouseLeave={resetHeroDepth}
    >
      <div className="hero-editorial-inner section-inner">
        <div className="hero-editorial-copy">
          <p className="hero-editorial-eyebrow">
            <span className="hero-editorial-index" aria-hidden="true">01</span>
            THE NAIL RESORT <i aria-hidden="true">/</i> NAIL ART <i aria-hidden="true">/</i> BEAUTY <i aria-hidden="true">/</i> EXPRESSION
          </p>
          <h1 className="hero-editorial-title">
            <span className="hero-title-line hero-title-line-one">Your nails.</span>
            <span className="hero-title-line hero-title-line-two">Your signature.</span>
          </h1>
          <p className="hero-editorial-description">
            Thoughtfully crafted nail artistry, designed to make every detail feel distinctly yours.
          </p>
          <div className="hero-editorial-actions" aria-label="Hero actions">
            <button onClick={() => onNav('Booking')} className="hero-primary-cta">
              <span>Book an Appointment</span>
              <span aria-hidden="true">↗</span>
            </button>
            <button onClick={() => onNav('Gallery')} className="hero-secondary-cta editorial-link">
              Explore the Lookbook
            </button>
          </div>
        </div>

        <div className="hero-editorial-visual" aria-label="THE NAIL RESORT nail artistry">
          <div className="hero-image-depth">
            <LazyImg
              src={image}
              fallbackSrc={fallbackImage}
              alt="Editorial view of detailed THE NAIL RESORT nail artistry"
              className="hero-editorial-image"
              eager
            />
          </div>
          <div className="hero-visual-index" aria-hidden="true">
            <span>THE NAIL RESORT</span>
            <span>NAIL ART STUDY</span>
          </div>
          <span className="hero-visual-caption" aria-hidden="true">01 — MANICURE / FORM / FINISH</span>
        </div>
      </div>

      <div className="hero-scroll-marker" aria-hidden="true">
        <span>SCROLL</span>
        <i />
      </div>
    </section>
  )
}

// ── ABOUT ─────────────────────────────────────────────────────────────────────
function About({
  onNav,
  primaryImage,
  secondaryImage,
}: {
  onNav: (id: string) => void
  primaryImage: string
  secondaryImage: string
}) {
  const ref = useReveal()
  const principles = [
    { number: '01', title: 'Detail', copy: 'Every line, length, and finish is considered with precision.' },
    { number: '02', title: 'Craft', copy: 'Nail artistry shaped with purpose, patience, and care.' },
    { number: '03', title: 'Expression', copy: 'A look should feel personal, distinctive, and unmistakably yours.' },
    { number: '04', title: 'Experience', copy: 'Comfort, trust, and thoughtful presentation guide every appointment.' },
  ]

  return (
    <section id="about" className="about-editorial section-safe">
      <div ref={ref} className="reveal section-inner">
        <header className="about-introduction">
          <p className="eyebrow"><span aria-hidden="true">03</span> THE NAIL STUDIO</p>
          <div className="about-introduction-grid">
            <h2 className="type-section">More than <em>a manicure.</em></h2>
            <div className="about-introduction-copy">
              <p>
                THE NAIL RESORT approaches nail design as a balance of personal expression,
                precision, and presentation.
              </p>
              <p>
                Every appointment is considered from the first shape to the final finish,
                creating an experience built around comfort and confidence.
              </p>
            </div>
          </div>
        </header>

        <div className="about-principles" aria-label="Brand principles">
          {principles.map((principle) => (
            <article className="about-principle" key={principle.number}>
              <span>{principle.number}</span>
              <h3>{principle.title}</h3>
              <p>{principle.copy}</p>
            </article>
          ))}
        </div>

        <div className="about-visual-story">
          <figure className="about-primary-image">
            <LazyImg
              src={primaryImage}
              fallbackSrc={DEFAULT_HOMEPAGE_IMAGES.aboutPrimary}
              alt="Detailed manicure artwork with a polished finish"
              className="about-editorial-image"
            />
          </figure>
          <div className="about-story-copy">
            <p className="type-meta">THE EXPERIENCE</p>
            <h3>A studio approach shaped around the individual.</h3>
            <p>
              The work begins with intention: a service, shape, and finish that suits the
              look you want to create. The result is expressive nail art presented with care.
            </p>
          </div>
          <figure className="about-secondary-image">
            <LazyImg
              src={secondaryImage}
              fallbackSrc={DEFAULT_HOMEPAGE_IMAGES.aboutSecondary}
              alt="Close-up of decorative nail artistry"
              className="about-editorial-image"
            />
          </figure>
        </div>

        <footer className="about-actions">
          <button onClick={() => onNav('Booking')} className="about-primary-cta">
            <span>BOOK YOUR APPOINTMENT</span>
            <span aria-hidden="true">↗</span>
          </button>
          <button onClick={() => onNav('Gallery')} className="about-secondary-cta editorial-link">
            EXPLORE THE LOOKBOOK
          </button>
        </footer>
      </div>
    </section>
  )
}

// ── WHY US ────────────────────────────────────────────────────────────────────
function WhyUs({ onNav }: { onNav: (id: string) => void }) {
  const ref = useReveal()
  const steps = [
    { number: '01', title: 'Choose your look', copy: 'Explore the services and nail looks that fit your style.' },
    { number: '02', title: 'Make it yours', copy: 'Choose a service, length, and finish that feels personal.' },
    { number: '03', title: 'Book your appointment', copy: 'Continue through the existing booking experience.' },
    { number: '04', title: 'Arrive ready', copy: 'Bring your chosen direction and allow the look to take shape.' },
  ]

  return (
    <section className="about-process section-safe">
      <div ref={ref} className="reveal section-inner">
        <header className="about-process-header">
          <p className="eyebrow"><span aria-hidden="true">04</span> THE EXPERIENCE</p>
          <h2 className="type-section">From idea <em>to expression.</em></h2>
        </header>
        <div className="about-process-grid">
          {steps.map((step) => (
            <article className="about-process-step" key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </article>
          ))}
        </div>
        <div className="about-process-cta">
          <button onClick={() => onNav('Booking')} className="about-primary-cta">
            <span>BOOK AN APPOINTMENT</span>
            <span aria-hidden="true">↗</span>
          </button>
          <button onClick={() => onNav('Gallery')} className="about-secondary-cta editorial-link">
            EXPLORE THE LOOKBOOK
          </button>
        </div>
      </div>
    </section>
  )
}

// ── SERVICES ──────────────────────────────────────────────────────────────────
function Services({ onNav }: { onNav: (id: string, menuItemId?: string) => void }) {
  const ref = useReveal()
  const { items, status } = usePriceMenu()

  return (
    <section id="services" className="service-catalogue section-safe">
      <div ref={ref} className="reveal section-inner">
        <header className="service-catalogue-header">
          <p className="eyebrow"><span aria-hidden="true">01</span> THE SERVICES</p>
          <h2 className="type-section">Designed to be <em>noticed.</em></h2>
          <p className="service-catalogue-intro">
            Explore the studio menu alongside work from our nail artists. Select a service to begin your appointment request.
          </p>
        </header>

        {status === 'loading' && <p className="price-menu-state" role="status">Loading the current studio menu…</p>}
        {status === 'error' && <p className="price-menu-state" role="alert">The studio menu is temporarily unavailable. Please try again later.</p>}
        {status === 'ready' && items.length === 0 && <p className="price-menu-state">The studio menu is being updated.</p>}
        {status === 'ready' && items.length > 0 && (
          <PriceMenuList
            items={items}
            actionLabel="Book"
            onSelect={(item) => onNav('Booking', item.id)}
          />
        )}
      </div>
    </section>
  )
}

// ── GALLERY ───────────────────────────────────────────────────────────────────
function Gallery({ onNav, images }: { onNav: (id: string) => void; images: HomepageImages['lookbook'] }) {
  const ref = useReveal()
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null)
  const viewerRef = useRef<HTMLDivElement>(null)
  const viewerOpen = selectedIndex !== null

  const photos = [
    { alt: 'Detailed pink and floral nail artwork' },
    { alt: 'Close-up of metallic stiletto nail set' },
    { alt: 'Pink and white French-style nail artwork' },
    { alt: 'Decorative stiletto nail set' },
    { alt: 'Bow-themed nail artwork' },
    { alt: 'Detailed patterned nail set' },
    { alt: 'Stiletto nail set with contrasting details' },
    { alt: 'Hand posing with a decorated nail set' },
  ].map((photo, index) => ({
    ...photo,
    fallbackUrl: DEFAULT_HOMEPAGE_IMAGES.lookbook[index],
    url: images[index] || DEFAULT_HOMEPAGE_IMAGES.lookbook[index],
  }))

  useEffect(() => {
    if (!viewerOpen) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedIndex(null)
      if (event.key === 'ArrowLeft') {
        setSelectedIndex((current) =>
          current === null ? null : (current - 1 + photos.length) % photos.length,
        )
      }
      if (event.key === 'ArrowRight') {
        setSelectedIndex((current) =>
          current === null ? null : (current + 1) % photos.length,
        )
      }
      if (event.key === 'Tab') {
        const buttons = viewerRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])')
        if (!buttons?.length) return
        const first = buttons[0]
        const last = buttons[buttons.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      window.requestAnimationFrame(() => lastTriggerRef.current?.focus())
    }
  }, [viewerOpen, photos.length])

  const openViewer = (index: number, trigger: HTMLButtonElement) => {
    lastTriggerRef.current = trigger
    setSelectedIndex(index)
  }

  const closeViewer = () => setSelectedIndex(null)
  const showPrevious = () => setSelectedIndex((current) =>
    current === null ? null : (current - 1 + photos.length) % photos.length,
  )
  const showNext = () => setSelectedIndex((current) =>
    current === null ? null : (current + 1) % photos.length,
  )

  return (
    <section id="gallery" className="lookbook-section section-safe">
      <div ref={ref} className="reveal section-inner">
        <header className="lookbook-header">
          <p className="eyebrow"><span aria-hidden="true">02</span> THE LOOKBOOK</p>
          <h2 className="type-section">Details worth <em>looking twice at.</em></h2>
          <p className="lookbook-intro">
            A curated edit of nail artistry, shape, finish, and form.
          </p>
        </header>

        <div className="lookbook-editorial-grid">
          {photos.map((photo, index) => (
            <button
              type="button"
              key={photo.url}
              className={`lookbook-item lookbook-item-${index + 1}`}
              onClick={(event) => openViewer(index, event.currentTarget)}
              aria-label={`Open look ${String(index + 1).padStart(2, '0')}`}
            >
              <span className="lookbook-image-wrap">
                <LazyImg
                  src={photo.url}
                  fallbackSrc={photo.fallbackUrl}
                  alt={photo.alt}
                  className="lookbook-image"
                />
              </span>
              <span className="lookbook-meta" aria-hidden="true">
                <span>LOOK {String(index + 1).padStart(2, '0')}</span>
                <span aria-hidden="true">↗</span>
              </span>
            </button>
          ))}
        </div>

        <div className="lookbook-footer">
          <button onClick={() => onNav('Booking')} className="lookbook-book-button">
            <span>Book an Appointment</span>
            <span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>

      {selectedIndex !== null && (
        <div
          ref={viewerRef}
          className="lookbook-viewer"
          role="dialog"
          aria-modal="true"
          aria-label={`Lookbook image ${selectedIndex + 1} of ${photos.length}`}
        >
          <button
            ref={closeButtonRef}
            type="button"
            className="lookbook-viewer-close"
            onClick={closeViewer}
            aria-label="Close image viewer"
          >
            CLOSE
          </button>
          <button
            type="button"
            className="lookbook-viewer-arrow lookbook-viewer-prev"
            onClick={showPrevious}
            aria-label="Previous image"
          >
            ←
          </button>
          <figure className="lookbook-viewer-figure">
            <LazyImg
              src={photos[selectedIndex].url}
              fallbackSrc={photos[selectedIndex].fallbackUrl}
              alt={photos[selectedIndex].alt}
              eager
            />
            <figcaption>
              LOOK {String(selectedIndex + 1).padStart(2, '0')} <span>{selectedIndex + 1} / {photos.length}</span>
            </figcaption>
          </figure>
          <button
            type="button"
            className="lookbook-viewer-arrow lookbook-viewer-next"
            onClick={showNext}
            aria-label="Next image"
          >
            →
          </button>
        </div>
      )}
    </section>
  )
}

// ── TESTIMONIALS ──────────────────────────────────────────────────────────────
function Testimonials() {
  const ref = useReveal()
  const [idx, setIdx] = useState(0)
  const REVIEWS = [
    { name: 'Adaeze O.',   init: 'A', text: 'Absolutely exceptional. My nails have never looked this beautiful. The attention to detail is unmatched — I felt like royalty from start to finish.' },
    { name: 'Chiamaka N.', init: 'C', text: 'The Nail Resort is in a league of its own. Pristine environment, incredibly talented artist, and my set lasted over three weeks perfectly.' },
    { name: 'Blessing I.', init: 'B', text: 'I came in nervous and left absolutely confident. Every concern was addressed, the experience was calming, and my nails turned out stunning.' },
    { name: 'Tomiwa F.',   init: 'T', text: "Best nail experience in Port Harcourt, period. The precision, the hygiene, the warmth — I won't go anywhere else." },
  ]
  const prev = () => setIdx(i => (i-1+REVIEWS.length)%REVIEWS.length)
  const next = () => setIdx(i => (i+1)%REVIEWS.length)
  return (
    <section style={{ background: 'var(--ink)', padding: '100px 0' }}>
      <div ref={ref} className="reveal section-inner">
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <Eyebrow>Testimonials</Eyebrow>
          <SectionTitle light>Words From Our <em style={{ color: 'var(--gold)' }}>Clients</em></SectionTitle>
        </div>
        <div style={{ maxWidth: 680, margin: '0 auto' }}>
          <div key={idx} className="anim-fade-in" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(200,164,77,0.14)', borderRadius: 'var(--radius-lg)', padding: 'clamp(28px,5vw,48px)', backdropFilter: 'blur(12px)' }}>
            <div style={{ color: 'var(--gold)', fontSize: '1.4rem', marginBottom: 20, letterSpacing: 3 }}>★★★★★</div>
            <p className="font-display" style={{ fontSize: 'clamp(1.05rem,2.5vw,1.35rem)', lineHeight: 1.72, color: '#111111', fontStyle: 'italic', marginBottom: 28 }}>"{REVIEWS[idx].text}"</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--gold-subtle)', border: '1px solid var(--gold-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gold)', fontWeight: 700, fontFamily: 'var(--font-ui)', fontSize: '0.88rem' }}>{REVIEWS[idx].init}</div>
              <span className="font-sans" style={{ color: '#111111', fontSize: '0.88rem', fontWeight: 500 }}>{REVIEWS[idx].name}</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 28 }}>
            <button onClick={prev} style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', fontSize: '0.9rem' }}>←</button>
            {REVIEWS.map((_,i) => <button key={i} onClick={() => setIdx(i)} style={{ width: i===idx?22:6, height: 6, borderRadius: 4, background: i===idx?'var(--gold)':'rgba(255,255,255,0.2)', border: 'none', cursor: 'pointer', transition: 'all 0.3s', padding: 0 }} />)}
            <button onClick={next} style={{ width: 38, height: 38, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', fontSize: '0.9rem' }}>→</button>
          </div>
        </div>
      </div>
    </section>
  )
}

// ── POLICIES ──────────────────────────────────────────────────────────────────
function Policies() {
  const ref = useReveal()
  const [open, setOpen] = useState<string | null>(null)
  const ITEMS = [
    { icon: '◈', title: 'Appointment Policy', body: 'All appointments must be booked in advance. Walk-ins are accommodated based on availability. A deposit may be required to confirm your slot.' },
    { icon: '⏱', title: 'Arrival Policy',     body: 'Please arrive no later than 5 minutes before your appointment. Late arrivals may result in reduced service time or rescheduling.' },
    { icon: '📅', title: 'Cancellation',      body: 'We request at least 24 hours notice. Late cancellations within 24 hours may result in forfeiture of deposit.' },
    { icon: '⚠',  title: 'No Show Policy',    body: 'No-shows forfeit their deposit. Consistent no-shows may result in being unable to book future appointments.' },
    { icon: '💳', title: 'Payment Policy',    body: 'We accept bank transfer and cash. Full payment is due at the time of service. Deposits are required for certain services.' },
    { icon: '↩',  title: 'Refund Policy',     body: 'We do not offer refunds on completed services. If dissatisfied, contact us within 48 hours and we will work to resolve the concern.' },
    { icon: '🔧', title: 'Repairs Policy',    body: 'Complimentary repairs within 5 days for breakages due to application issues. Damage from misuse or improper aftercare is subject to a repair fee.' },
  ]
  return (
    <section className="section-safe" style={{ background: 'var(--bg)', padding: '100px 0' }}>
      <div ref={ref} className="reveal section-inner" style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <Eyebrow>Policies</Eyebrow>
          <SectionTitle>Our <em style={{ color: 'var(--gold)' }}>Commitments</em></SectionTitle>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {ITEMS.map(({ icon, title, body }) => (
            <div key={title} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', boxShadow: open===title?'var(--shadow-sm)':'none', transition: 'box-shadow 0.3s' }}>
              <button onClick={() => setOpen(open===title?null:title)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', background: open===title?'var(--blush)':'var(--surface)', border: 'none', cursor: 'pointer', textAlign: 'left', gap: 12, transition: 'background 0.25s' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: '0.95rem', color: 'var(--gold)', width: 20, textAlign: 'center' }}>{icon}</span>
                  <span className="font-serif" style={{ fontSize: '0.97rem', fontWeight: 600, color: 'var(--ink)' }}>{title}</span>
                </div>
                <span style={{ color: 'var(--gold)', fontSize: '1.2rem', lineHeight: 1, transform: open===title?'rotate(45deg)':'none', transition: 'transform 0.3s', flexShrink: 0 }}>+</span>
              </button>
              {open===title && (
                <div className="anim-fade-in" style={{ padding: '0 24px 20px', background: 'var(--blush)' }}>
                  <p className="font-sans" style={{ fontSize: '0.875rem', lineHeight: 1.75, color: 'var(--muted)' }}>{body}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ── CONTACT ───────────────────────────────────────────────────────────────────
function Contact() {
  const ref = useReveal()
  // EDITABLE ADDRESS — update these values
  const ADDRESS = { line1: '86 Ada George Road', line2: 'Adjacent Royal Dynasty Filling Station', city: 'Port Harcourt' }
  const HOURS = [
    { day: 'Monday',    time: '8AM – 6PM' }, { day: 'Tuesday',  time: '8AM – 6PM' },
    { day: 'Wednesday', time: '8AM – 6PM' }, { day: 'Thursday', time: '8AM – 6PM' },
    { day: 'Friday',    time: '8AM – 6PM' }, { day: 'Saturday', time: '8AM – 6PM' },
    { day: 'Sunday',    time: 'On Request' },
  ]
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  return (
    <section id="contact" className="section-safe" style={{ background: 'var(--blush)', padding: '100px 0' }}>
      <div ref={ref} className="reveal section-inner">
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <Eyebrow>Contact</Eyebrow>
          <SectionTitle>Find <em style={{ color: 'var(--gold)' }}>Us</em></SectionTitle>
        </div>
        <div className="contact-grid">
          {/* Info card */}
          <div className="card" style={{ padding: 'clamp(24px,4vw,36px)' }}>
            <h3 className="font-serif" style={{ fontSize: '1.25rem', marginBottom: 24, color: 'var(--ink)' }}>Get In Touch</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <a href="tel:07065614650" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'var(--ink-soft)' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--blush)', color: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', flexShrink: 0 }}>☎</div>
                <span className="font-sans" style={{ fontSize: '0.875rem' }}>07065614650</span>
              </a>
              <a href="mailto:chidimmacodlins@gmail.com" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'var(--ink-soft)' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--blush)', color: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', flexShrink: 0 }}>✉</div>
                <span className="font-sans" style={{ fontSize: '0.8rem', wordBreak: 'break-all' }}>chidimmacodlins@gmail.com</span>
              </a>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--blush)', color: 'var(--gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', flexShrink: 0 }}>⌖</div>
                <div className="font-sans" style={{ fontSize: '0.875rem', color: 'var(--ink-soft)', lineHeight: 1.7 }}>
                  {ADDRESS.line1}<br/>{ADDRESS.line2}<br/>{ADDRESS.city}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
                  className="btn btn-ghost"
                  style={{ width: 44, height: 44, borderRadius: '50%', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                ><Icon /></a>
              ))}
            </div>
          </div>
          {/* Hours card */}
          <div className="card" style={{ padding: 'clamp(24px,4vw,36px)' }}>
            <h3 className="font-serif" style={{ fontSize: '1.25rem', marginBottom: 24, color: 'var(--ink)' }}>Business Hours</h3>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {HOURS.map(({ day, time }) => {
                const isToday = day === today
                return (
                  <div key={day} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 0', borderBottom: '1px solid var(--border-soft)' }}>
                    <span className="font-sans" style={{ fontSize: '0.875rem', color: isToday?'var(--gold)':'var(--ink-soft)', fontWeight: isToday?600:400, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {day}
                      {isToday && <span style={{ fontSize: '0.58rem', background: 'var(--gold)', color: '#11110F', padding: '1px 6px', borderRadius: 99, fontFamily: 'var(--font-ui)', fontWeight: 600 }}>Today</span>}
                    </span>
                    <span className="font-sans" style={{ fontSize: '0.875rem', color: time==='Closed'?'var(--muted-2)':'var(--ink-soft)', fontStyle: time==='Closed'?'italic':'normal' }}>{time}</span>
                  </div>
                )
              })}
            </div>
          </div>
          {/* Map */}
          <div style={{ borderRadius: 'var(--radius-lg)', overflow: 'hidden', minHeight: 300, border: '1px solid var(--border)', position: 'relative', boxShadow: 'var(--shadow-sm)' }}>
            <iframe
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3975.8329!2d7.0134!3d4.8156!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2z!5e0!3m2!1sen!2sng!4v1"
              style={{ width: '100%', height: '100%', position: 'absolute', inset: 0, border: 0, filter: 'saturate(0.65) contrast(1.05)' }}
              allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" title="The Nail Resort location"
            />
            <div className="glass" style={{ position: 'absolute', bottom: 14, left: 14, padding: '9px 14px', borderRadius: 'var(--radius-md)' }}>
              <p className="font-sans" style={{ fontSize: '0.76rem', color: 'var(--ink)' }}>Ada George Road, Port Harcourt</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

// ── FOOTER ────────────────────────────────────────────────────────────────────
function Footer({ onNav }: { onNav: (id: string) => void }) {
  return (
    <footer className="luxury-footer">
      <div className="section-inner">
        <div className="luxury-footer-grid">
          <div className="luxury-footer-brand">
            <BrandLogo className="brand-logo-footer" />
            <p>Luxury nail artistry, thoughtfully crafted for every detail of your self-care experience.</p>
          </div>
          <nav className="luxury-footer-nav" aria-label="Footer navigation">
            {[{label:'Home',target:'Home'}, {label:'Services',target:'Services'}, {label:'Lookbook',target:'Gallery'}, {label:'About',target:'About'}, {label:'Book Appointment',target:'Booking'}, {label:'Studio Access',target:'Admin'}].map(item => (
              <button key={item.label} onClick={() => onNav(item.target)} className="editorial-link">
                {item.label}
              </button>
            ))}
          </nav>
          <address className="luxury-footer-contact">
            <span className="type-meta">Studio</span>
            <p>86 Ada George Road<br />Adjacent Royal Dynasty Filling Station<br />Port Harcourt</p>
            <a className="editorial-link" href="tel:07065614650">07065614650</a>
            <a className="editorial-link" href="mailto:chidimmacodlins@gmail.com">chidimmacodlins@gmail.com</a>
          </address>
        </div>
        <div className="luxury-footer-bottom">
          <p>© {new Date().getFullYear()} The Nail Resort</p>
          <p>Luxury nail artistry</p>
        </div>
      </div>
    </footer>
  )
}

// ── AI ASSISTANT ──────────────────────────────────────────────────────────────
type AIMsg = { role: 'user' | 'ai'; text: string }

function getMenuStartingPrice(items: ReturnType<typeof usePriceMenu>['items'], term: string) {
  const prices = items
    .filter((item) => `${item.name} ${item.category}`.toLowerCase().includes(term))
    .map((item) => item.price)
  return prices.length ? formatNaira(Math.min(...prices)) : null
}

function getAIReply(msg: string, menuItems: ReturnType<typeof usePriceMenu>['items']): string {
  const q = msg.toLowerCase()
  const priceLines = menuItems.map((item) => `• ${item.name} – ${formatNaira(item.price)}`).join('\n')
  const softGelPrice = getMenuStartingPrice(menuItems, 'soft gel')
  const overlaysPrice = getMenuStartingPrice(menuItems, 'overlays')
  if (q.includes('wedding')||q.includes('bridal')) return "For a bridal look, I'd suggest nude or blush tones with subtle gold accents. Almond or coffin shapes photograph beautifully. Our Hard Gel or Polygel sets give you the longevity for your big day. Want to book a bridal consultation? 💍"
  if (q.includes('office')||q.includes('work')||q.includes('corporate')) return `For a professional setting, short-to-medium almond or square shapes in nude, taupe, or classic red work beautifully. ${softGelPrice ? `Builder Gel Soft Gel starts from ${softGelPrice}` : 'Ask us about current builder gel availability'}, while ${overlaysPrice ? `Overlays start from ${overlaysPrice}` : 'overlay pricing is available in the studio menu'}.`
  if (q.includes('summer')||q.includes('vacation')) return "Summer nails call for bold colours — coral, bright white, aqua or neons. Coffin or stiletto shapes with glitter stand out. Gel Extensions are ideal for beach trips. ☀️"
  if (q.includes('natural')||q.includes('minimal')) return `For a minimal look: short oval or almond in sheer nude or clear gel. Overlays strengthen natural nails while looking effortlessly clean. ${overlaysPrice ? `Overlays start from ${overlaysPrice}.` : 'Check the studio menu for current overlay pricing.'}`
  if (q.includes('quiz')||q.includes('help me choose')||q.includes('recommend')) return "I'd love to help! Use the Style Quiz tab above — answer 3 quick questions and I'll recommend the perfect service for you. ✦"
  if (q.includes('aftercare')||q.includes('maintain')||q.includes('how long')) return "Aftercare tips:\n\n✦ Avoid water for 2–4 hours after application\n✦ Wear gloves for chores\n✦ Apply cuticle oil daily\n✦ Never pick or peel — visit us for safe removal\n\nWith proper care, sets last 3–4 weeks."
  if (q.includes('price')||q.includes('cost')||q.includes('how much')) return priceLines
    ? `Our current services:\n\n${priceLines}\n\nLength determines the final price.`
    : 'The studio menu is temporarily unavailable. Please check back shortly for current prices.'
  if (q.includes('hour')||q.includes('open')||q.includes('when')) return "We're open:\n\nMonday–Saturday: 8AM – 6PM\nSunday: On Request\n\nBook in advance to secure your slot!"
  if (q.includes('where')||q.includes('location')||q.includes('address')) return "We're at:\n\n86 Ada George Road,\nAdjacent Royal Dynasty Filling Station,\nPort Harcourt. 📍"
  if (q.includes('book')||q.includes('appoint')||q.includes('reserve')) return "You can book directly using our Booking section on this page, or WhatsApp us at 07065614650. A deposit may be required to secure your slot. ✦"
  if (q.includes('cancel')||q.includes('reschedule')) return "We ask for at least 24 hours notice for cancellations. Rescheduling is always welcome — just WhatsApp us at 07065614650."
  if (q.includes('hygiene')||q.includes('safe')||q.includes('steril')) return "Hygiene is one of our highest priorities. Sterilised tools, fresh files per client, and an impeccably clean studio. Your safety is never compromised. ✦"
  if (q.includes('hello')||q.includes('hi')||q.includes('hey')) return "Hello! Welcome to THE NAIL RESORT ✦\n\nI can help you with:\n• Style recommendations\n• Service & pricing info\n• Booking guidance\n• Aftercare tips\n\nWhat can I help you with?"
  return "Great question! I'm best at nail style recommendations, pricing, hours, booking, and aftercare. Reach our team directly at 07065614650 or WhatsApp for personalised help. ✦"
}

function AIAssistant() {
  const { items: menuItems } = usePriceMenu()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<AIMsg[]>([{ role: 'ai', text: "Hello! I'm your AI nail assistant ✦\n\nAsk me about styles, services, pricing, aftercare or booking. How can I help?" }])
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [tab, setTab] = useState<'chat'|'quiz'>('chat')
  const [quiz, setQuiz] = useState({ step: 0, occasion: '', length: '', color: '' })
  const bottom = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open && bottom.current) bottom.current.scrollIntoView({ behavior: 'smooth' }) }, [msgs, open])

  const send = useCallback((text?: string) => {
    const msg = (text || input).trim(); if (!msg) return
    setInput('')
    setMsgs(m => [...m, { role: 'user', text: msg }])
    setTyping(true)
    setTimeout(() => { setMsgs(m => [...m, { role: 'ai', text: getAIReply(msg, menuItems) }]); setTyping(false) }, 800 + Math.random() * 500)
  }, [input, menuItems])

  const OCCASIONS = ['Wedding / Bridal','Office / Work','Vacation / Holiday','Date Night','Everyday Wear']
  const LENGTHS   = ['Short','Medium','Long','Extra Long']
  const COLORS    = ['Nude / Neutral','Pink / Blush','Bold & Bright','Dark & Moody','Classic Red','Glitter / Art']

  const quizResult = () => {
    const { occasion, length, color } = quiz
    const priceLabel = (term: string) => {
      const price = getMenuStartingPrice(menuItems, term)
      return price ? `starting from ${price}` : 'check the current studio menu for pricing'
    }
    let svc = `Builder Gel Soft Gel (${priceLabel('soft gel')})`
    if (occasion.includes('Wedding')) svc = `Builder Gel Hard Gel or Poly Gel (${priceLabel('hard gel')})`
    if (occasion.includes('Office')) svc = `Overlays (${priceLabel('overlays')})`
    if (length==='Long'||length==='Extra Long') svc = `Gel X or Acrylic (${priceLabel('gel x')})`
    return `Based on your preferences:\n\n✦ Occasion: ${occasion}\n✦ Length: ${length}\n✦ Colour: ${color}\n\nRecommendation: ${svc}\n\nThis will give you the perfect look for your lifestyle. Book now to get started!`
  }

  return (
    <>
      <button onClick={() => setOpen(!open)} className="anim-pulse-gold"
        style={{ position: 'fixed', bottom: 140, right: 16, zIndex: 48, width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg,var(--gold),var(--gold-light))', color: '#fff', border: 'none', cursor: 'pointer', boxShadow: 'var(--shadow-gold)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', transition: 'transform 0.3s' }}
        aria-label="AI Nail Assistant"
        onMouseEnter={e=>(e.currentTarget as HTMLButtonElement).style.transform='scale(1.12)'}
        onMouseLeave={e=>(e.currentTarget as HTMLButtonElement).style.transform='scale(1)'}
      >✦</button>

      {open && (
        <div className="ai-panel anim-scale-in">
          {/* Header */}
          <div style={{ background: '#0E0D0C', padding: '16px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(200,164,77,0.18)', border: '1px solid rgba(200,164,77,0.32)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}>✦</div>
              <div>
                <div className="font-serif" style={{ color: '#F5F0EB', fontSize: '0.88rem', fontWeight: 600 }}>AI Nail Assistant</div>
                <div className="font-ui" style={{ color: 'var(--gold)', fontSize: '0.56rem', letterSpacing: '0.12em' }}>THE NAIL RESORT</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', color: 'rgba(245,240,235,0.45)', cursor: 'pointer', fontSize: '1.1rem', lineHeight: 1, padding: 4 }}>×</button>
          </div>
          {/* Tabs */}
          <div style={{ display: 'flex', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
            {(['chat','quiz'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} className="font-ui" style={{ flex: 1, padding: '10px 0', fontSize: '0.6rem', letterSpacing: '0.15em', textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer', color: tab===t?'var(--gold)':'var(--muted)', fontWeight: tab===t?600:400, borderBottom: `2px solid ${tab===t?'var(--gold)':'transparent'}`, transition: 'all 0.2s' }}>
                {t==='chat'?'💬 Ask Me':'✦ Style Quiz'}
              </button>
            ))}
          </div>
          {tab==='chat' ? (
            <>
              <div className="no-scroll" style={{ height: 300, overflowY: 'auto', background: 'var(--bg)', padding: '16px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                {msgs.map((m, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: m.role==='user'?'flex-end':'flex-start' }}>
                    <div style={{ maxWidth: '82%', padding: '11px 14px', borderRadius: m.role==='user'?'16px 16px 4px 16px':'16px 16px 16px 4px', background: m.role==='user'?'var(--ink)':'var(--surface)', color: m.role==='user'?'var(--bg)':'var(--ink)', border: m.role==='ai'?'1px solid var(--border)':'none', boxShadow: 'var(--shadow-xs)', fontSize: '0.82rem', lineHeight: 1.65, fontFamily: 'Inter,sans-serif', whiteSpace: 'pre-line' }}>
                      {m.text}
                    </div>
                  </div>
                ))}
                {typing && (
                  <div style={{ display: 'flex', gap: 5, padding: '9px 13px', background: 'var(--surface)', borderRadius: '16px 16px 16px 4px', border: '1px solid var(--border)', width: 'fit-content' }}>
                    <span className="typing-dot"/><span className="typing-dot"/><span className="typing-dot"/>
                  </div>
                )}
                <div ref={bottom} />
              </div>
              {/* Quick prompts */}
              <div className="no-scroll" style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '8px 12px', background: 'var(--surface-2)', borderTop: '1px solid var(--border)' }}>
                {['Pricing','Book now','Hours','Aftercare','Location'].map(p => (
                  <button key={p} onClick={() => send(p)} className="font-ui" style={{ whiteSpace: 'nowrap', padding: '5px 11px', borderRadius: 99, background: 'var(--surface)', border: '1px solid var(--border)', fontSize: '0.6rem', letterSpacing: '0.08em', color: 'var(--ink)', cursor: 'pointer', flexShrink: 0, transition: 'all 0.2s' }}>
                    {p}
                  </button>
                ))}
              </div>
              {/* Input */}
              <div style={{ display: 'flex', gap: 8, padding: '10px 12px', background: 'var(--surface)', borderTop: '1px solid var(--border)' }}>
                <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key==='Enter' && send()}
                  placeholder="Ask about styles, pricing…"
                  className="input-luxury" style={{ flex: 1, padding: '10px 12px', fontSize: '0.78rem', borderRadius: 'var(--radius-md)' }}
                />
                <button onClick={() => send()} className="btn btn-gold" style={{ padding: '10px 13px', borderRadius: 'var(--radius-md)', flexShrink: 0, fontSize: '0.8rem' }}>→</button>
              </div>
            </>
          ) : (
            <div style={{ background: 'var(--bg)', padding: '22px 18px', minHeight: 340 }}>
              {quiz.step < 3 ? (
                <div>
                  <p className="font-ui" style={{ fontSize: '0.6rem', letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 4 }}>Step {quiz.step+1} of 3</p>
                  <p className="font-serif" style={{ fontSize: '1rem', color: 'var(--ink)', marginBottom: 18, lineHeight: 1.3 }}>
                    {quiz.step===0?"What's the occasion?":quiz.step===1?'Preferred nail length?':'Favourite colour?'}
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(quiz.step===0?OCCASIONS:quiz.step===1?LENGTHS:COLORS).map(opt => (
                      <button key={opt} onClick={() => {
                        if (quiz.step===0) setQuiz(q=>({...q,occasion:opt,step:1}))
                        else if (quiz.step===1) setQuiz(q=>({...q,length:opt,step:2}))
                        else setQuiz(q=>({...q,color:opt,step:3}))
                      }} className="font-sans" style={{ padding: '11px 14px', borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border)', background: 'var(--surface)', color: 'var(--ink)', cursor: 'pointer', textAlign: 'left', fontSize: '0.83rem', transition: 'all 0.2s' }}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="anim-scale-in">
                  <div style={{ fontSize: '1.4rem', textAlign: 'center', marginBottom: 10, color: 'var(--gold)' }}>✦</div>
                  <p className="font-sans" style={{ fontSize: '0.83rem', lineHeight: 1.72, color: 'var(--ink)', whiteSpace: 'pre-line' }}>{quizResult()}</p>
                  <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
                    <button onClick={() => setQuiz({ step:0, occasion:'', length:'', color:'' })} className="btn btn-outline" style={{ flex: 1, padding: '10px 0', fontSize: '0.6rem' }}>Retake</button>
                    <a href="https://wa.me/2347065614650" target="_blank" rel="noopener noreferrer" className="btn" style={{ flex: 1, background: '#25D366', color: '#fff', borderRadius: 'var(--radius-lg)', fontSize: '0.6rem', padding: '10px 0', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Book Now</a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}

// ── FABs ──────────────────────────────────────────────────────────────────────
// ── Social SVG Icons ──────────────────────────────────────────────────────────
function IgIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  )
}
function TkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.78a4.85 4.85 0 01-1.01-.09z"/>
    </svg>
  )
}
function WaIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}

const SOCIAL_LINKS = [
  { href: 'https://instagram.com',           label: 'Instagram', Icon: IgIcon },
  { href: 'https://tiktok.com',              label: 'TikTok',    Icon: TkIcon },
  { href: 'https://wa.me/2347065614650',     label: 'WhatsApp',  Icon: WaIcon },
]

function WhatsAppFAB() {
  return (
    <a href="https://wa.me/2347065614650" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"
      style={{ display: 'flex', width: 48, height: 48, borderRadius: '50%', background: '#25D366', boxShadow: '0 6px 20px rgba(37,211,102,0.35)', alignItems: 'center', justifyContent: 'center', transition: 'transform 0.3s, box-shadow 0.3s', textDecoration: 'none' }}
      onMouseEnter={e=>(e.currentTarget as HTMLAnchorElement).style.transform='scale(1.1)'}
      onMouseLeave={e=>(e.currentTarget as HTMLAnchorElement).style.transform='scale(1)'}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
    </a>
  )
}

function BackToTop() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const h = () => setShow(window.scrollY > 600)
    window.addEventListener('scroll', h, { passive: true })
    return () => window.removeEventListener('scroll', h)
  }, [])
  if (!show) return null
  return (
    <div className="back-to-top anim-fade-in">
      <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--ink)', cursor: 'pointer', boxShadow: 'var(--shadow-md)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', transition: 'all 0.3s' }}
        aria-label="Back to top"
      >↑</button>
    </div>
  )
}

function StickyBook({ onNav }: { onNav: (id: string) => void }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const h = () => setShow(window.scrollY > 320)
    window.addEventListener('scroll', h, { passive: true })
    return () => window.removeEventListener('scroll', h)
  }, [])
  if (!show) return null
  return (
    <div className="sticky-book-bar md:hidden anim-fade-in">
      <button onClick={() => onNav('Booking')} className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', borderRadius: 'var(--radius-lg)', fontSize: '0.72rem' }}>
        Book Appointment ✦
      </button>
    </div>
  )
}

// ── APP ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [dark, setDark] = useState(false)
  const [active, setActive] = useState('Home')
  const [route, setRoute] = useState<'home' | 'booking' | 'admin'>('home')
  const [initialBookingMenuItemId, setInitialBookingMenuItemId] = useState('')
  const [homepageImages, setHomepageImages] = useState<HomepageImages>({
    hero: null,
    aboutPrimary: null,
    aboutSecondary: null,
    lookbook: Array.from({ length: 8 }, () => null),
  })

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/homepage', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Homepage images are unavailable.')
        return response.json() as Promise<HomepageContentResponse>
      })
      .then((data) => {
        const isHomepageImage = (value: unknown): value is string | null =>
          value === null ||
          (typeof value === 'string' && value.startsWith('/api/homepage/images/'))
        if (
          !data.images ||
          !isHomepageImage(data.images.hero) ||
          !isHomepageImage(data.images.aboutPrimary) ||
          !isHomepageImage(data.images.aboutSecondary) ||
          !Array.isArray(data.images.lookbook) ||
          data.images.lookbook.length !== 8 ||
          !data.images.lookbook.every(isHomepageImage)
        ) {
          throw new Error('Homepage image configuration is invalid.')
        }
        setHomepageImages(data.images)
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        console.error('Using the bundled homepage image fallbacks.', error)
      })
    return () => controller.abort()
  }, [])

  // Persist theme
  useEffect(() => {
    const saved = localStorage.getItem('tnr-theme')
    if (saved === 'dark') setDark(true)
  }, [])
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    localStorage.setItem('tnr-theme', dark ? 'dark' : 'light')
  }, [dark])

  const toggle = useCallback(() => setDark(d => !d), [])
  const heroImage = homepageImages.hero || DEFAULT_HOMEPAGE_IMAGES.hero
  const aboutPrimaryImage = homepageImages.aboutPrimary || DEFAULT_HOMEPAGE_IMAGES.aboutPrimary
  const aboutSecondaryImage = homepageImages.aboutSecondary || DEFAULT_HOMEPAGE_IMAGES.aboutSecondary

  const onNav = useCallback((id: string, menuItemId?: string) => {
    if (id === 'Booking') {
      setInitialBookingMenuItemId(menuItemId ?? '')
      setRoute('booking')
      setActive('Booking')
      return
    }
    if (id === 'Admin') {
      setRoute('admin')
      return
    }
    if (id === 'Lookbook') id = 'Gallery'
    setRoute('home')
    setActive(id === 'Gallery' ? 'Lookbook' : id)
    const el = document.getElementById(id.toLowerCase())
    if (el) {
      const offset = 72
      const top = el.getBoundingClientRect().top + window.scrollY - offset
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }, [])

  // Active section tracking
  useEffect(() => {
    if (route !== 'home') return
    const ids = ['home','about','services','gallery','contact']
    const obs = new IntersectionObserver(
      entries =>       entries.forEach(e => {
        if (e.isIntersecting) {
          const section = e.target.id
          setActive(section === 'gallery' ? 'Lookbook' : section.charAt(0).toUpperCase()+section.slice(1))
        }
      }),
      { threshold: 0.25, rootMargin: '-60px 0px 0px 0px' }
    )
    ids.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [route])

  return (
    <ThemeCtx.Provider value={{ dark, toggle }}>
      <div className={`app-shell route-${route}`} style={{ background: 'var(--bg)', overflowX: 'hidden', transition: 'background 0.4s ease' }}>
        {route !== 'admin' && <Nav active={active} onNav={onNav} />}
        {route === 'admin' ? (
          <AdminPage onExit={() => { setRoute('home'); setActive('Home') }} />
        ) : route === 'home' ? (
          <>
            <Hero
              onNav={onNav}
              image={heroImage}
              fallbackImage={DEFAULT_HOMEPAGE_IMAGES.hero}
            />
            <About
              onNav={onNav}
              primaryImage={aboutPrimaryImage}
              secondaryImage={aboutSecondaryImage}
            />
            <WhyUs onNav={onNav} />
            <Services onNav={onNav} />
            <Gallery onNav={onNav} images={homepageImages.lookbook} />
            <Testimonials />
            <Policies />
            <Contact />
          </>
        ) : (
          <BookingPage
            onBack={() => setRoute('home')}
            initialMenuItemId={initialBookingMenuItemId}
          />
        )}
        {route !== 'admin' && <Footer onNav={onNav} />}

        {/* FAB stack — right side */}
        {route !== 'admin' && (
          <div className="fab-stack">
            <AIAssistant />
            <WhatsAppFAB />
          </div>
        )}

        {route !== 'admin' && <BackToTop />}
        {route !== 'admin' && <StickyBook onNav={onNav} />}
      </div>
    </ThemeCtx.Provider>
  )
}
