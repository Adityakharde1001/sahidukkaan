"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  ApiError,
  getMe,
  getMyNotifications,
  logoutSession,
  markAllNotificationsRead,
  markNotificationRead,
  updateMe,
} from "@/lib/api";
import {
  clearStoredAuth,
  getStoredAuth,
  getUserRoles,
  hasRole,
  setStoredAuth,
  subscribeAuthChange,
  type AuthUser,
} from "@/lib/auth";
import { getStoredLocation, subscribeLocationChange, type LocationState } from "@/lib/location";
import {
  getStoredLocale,
  getTranslations,
  LOCALE_CHANGE_EVENT,
  setStoredLocale,
  type SupportedLocale,
} from "@/lib/i18n";
import type { AppNotification } from "@/types/business";
import BrandLogo from "./ui/BrandLogo";
import CategoryIcon from "./ui/CategoryIcon";
import LocationModal from "./ui/LocationModal";

type AppShellProps = {
  children: React.ReactNode;
};

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [locationState, setLocationState] = useState<LocationState>({ label: "", city: "", mode: "unset", updatedAt: 0 });
  const [locale, setLocale] = useState<SupportedLocale>("en");
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const auth = getStoredAuth();
    setCurrentUser(auth.user);
    setLocationState(getStoredLocation());
    setLocale(getStoredLocale());

    if (auth.token) {
      void getMe(auth.token)
        .then((res) => {
          setStoredAuth(res.token, res.user);
          setCurrentUser(res.user);
          if (res.user.preferredLanguage === "en" || res.user.preferredLanguage === "hi" || res.user.preferredLanguage === "mr") {
            setLocale(res.user.preferredLanguage);
          }
        })
        .catch((err) => {
          if (err instanceof ApiError && err.status === 401) {
            clearStoredAuth();
            setCurrentUser(null);
          }
        });

      void getMyNotifications(auth.token)
        .then((res) => {
          setNotifications(res.items);
          setUnreadCount(res.unreadCount);
        })
        .catch(() => {
          // Non-blocking notification fetch
        });
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }

    const unsubAuth = subscribeAuthChange(() => {
      const nextAuth = getStoredAuth();
      setCurrentUser(nextAuth.user);
      if (nextAuth.token) {
        void getMyNotifications(nextAuth.token)
          .then((res) => {
            setNotifications(res.items);
            setUnreadCount(res.unreadCount);
          })
          .catch(() => undefined);
      } else {
        setNotifications([]);
        setUnreadCount(0);
      }
    });
    const unsubLoc = subscribeLocationChange((next) => setLocationState(next));
    function onLocaleChange(event: Event) {
      const detail = (event as CustomEvent<SupportedLocale>).detail;
      if (detail === "en" || detail === "hi" || detail === "mr") {
        setLocale(detail);
      }
    }
    window.addEventListener(LOCALE_CHANGE_EVENT, onLocaleChange);

    return () => {
      unsubAuth();
      unsubLoc();
      window.removeEventListener(LOCALE_CHANGE_EVENT, onLocaleChange);
    };
  }, [pathname]);

  useEffect(() => {
    setIsDrawerOpen(false);
    setIsAccountMenuOpen(false);
    setIsNotifOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsDrawerOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => drawerRef.current?.querySelector<HTMLAnchorElement>("a")?.focus());

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isDrawerOpen]);

  useEffect(() => {
    if (!isAccountMenuOpen && !isNotifOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (isAccountMenuOpen && !accountMenuRef.current?.contains(event.target as Node)) {
        setIsAccountMenuOpen(false);
      }
      if (isNotifOpen && !notifRef.current?.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsAccountMenuOpen(false);
        setIsNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isAccountMenuOpen, isNotifOpen]);

  async function handleLogout() {
    const { token } = getStoredAuth();
    if (token) {
      await logoutSession(token);
    }
    clearStoredAuth();
    setCurrentUser(null);
    setIsAccountMenuOpen(false);
    router.push("/login");
  }

  async function handleSwitchLocale(next: SupportedLocale) {
    setLocale(next);
    setStoredLocale(next);
    const { token } = getStoredAuth();
    if (token) {
      try {
        await updateMe({ preferredLanguage: next }, token);
      } catch {
        // local preference already applied
      }
    }
  }

  async function handleOpenNotifications() {
    const nextOpen = !isNotifOpen;
    setIsNotifOpen(nextOpen);
    if (nextOpen) {
      const { token } = getStoredAuth();
      if (token) {
        try {
          const res = await getMyNotifications(token);
          setNotifications(res.items);
          setUnreadCount(res.unreadCount);
        } catch {
          // keep current notifications
        }
      }
    }
  }

  async function handleMarkNotificationRead(item: AppNotification) {
    const { token } = getStoredAuth();
    if (token && !item.isRead) {
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await markNotificationRead(item.id, token);
      } catch {
        // non-blocking
      }
    }
    if (item.linkHref) {
      setIsNotifOpen(false);
      router.push(item.linkHref);
    }
  }

  async function handleMarkAllRead() {
    const { token } = getStoredAuth();
    if (!token) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead(token);
    } catch {
      // non-blocking
    }
  }

  function isPathActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const t = getTranslations(locale);
  const shortLocation = locationState.label
    ? locationState.label.length > 26
      ? `${locationState.label.slice(0, 24)}…`
      : locationState.label
    : t.selectCity;

  const customerNavigation = [
    { href: "/", label: t.nav.home, icon: "⌂" },
    { href: "/explore", label: t.nav.explore, icon: "⌕" },
    { href: "/categories", label: t.nav.categories, icon: "⊞" },
    { href: "/food", label: t.nav.food, icon: "🍽️" },
    { href: "/offers", label: t.nav.offers, icon: "🏷️" },
    { href: "/saved", label: t.nav.saved, icon: "♡" },
    { href: "/orders", label: t.nav.orders, icon: "🛍️" },
    { href: "/account", label: t.nav.account, icon: "◎" },
  ];

  const workspaceNavigation = [
    { href: "/business/new", label: t.nav.listBusiness, icon: "🏪" },
    { href: "/merchant", label: t.drawer.merchantWorkspace, icon: "📊" },
    { href: "/wholesale", label: t.drawer.wholesalePortal, icon: "📦" },
    { href: "/delivery", label: t.drawer.deliveryPortal, icon: "🛵" },
  ];

  const systemNavigation = [
    { href: "/settings", label: t.nav.settings, icon: "⚙" },
    { href: "/contact", label: t.footer.contact, icon: "✉" },
    { href: "/help", label: t.nav.help, icon: "?" },
  ];

  const legalNavigation = [
    { href: "/about", label: t.footer.about },
    { href: "/privacy", label: t.footer.privacy },
    { href: "/terms", label: t.footer.terms },
    { href: "/refund-policy", label: t.footer.refund },
    { href: "/grievance", label: t.footer.grievance },
  ];

  return (
    <>
      {!isAuthPage && (
        <header className="sd-app-header">
          <div className="sd-header-inner">
            <div className="sd-header-left">
              <button
                ref={triggerRef}
                type="button"
                className="sd-hamburger-btn"
                onClick={() => setIsDrawerOpen((v) => !v)}
                aria-label={isDrawerOpen ? t.nav.closeMenu : t.nav.menuBtn}
                aria-expanded={isDrawerOpen}
                aria-controls="sahidukkaan-navigation-drawer"
              >
                <span className={`sd-hamburger-lines ${isDrawerOpen ? "is-open" : ""}`} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              </button>

              <BrandLogo href="/" variant="responsive" size="md" priority />

              <button
                type="button"
                className="sd-header-location-btn"
                onClick={() => setIsLocationModalOpen(true)}
                aria-label={t.selectCity}
                title={locationState.label || t.selectCity}
              >
                <span style={{ color: "var(--sd-ink)", display: "inline-flex" }} aria-hidden="true">
                  <CategoryIcon name="pin" size={14} />
                </span>
                <span className="sd-header-location-text">{shortLocation}</span>
                <span aria-hidden="true" style={{ fontSize: 10, color: "var(--sd-muted)" }}>▾</span>
              </button>
            </div>

            <nav className="sd-header-nav" aria-label="Quick navigation">
              <div className="sd-header-nav-links">
                <Link href="/explore" className={`sd-header-nav-link ${isPathActive("/explore") ? "is-active" : ""}`}>
                  {t.explore}
                </Link>
                <Link href="/food" className={`sd-header-nav-link ${isPathActive("/food") ? "is-active" : ""}`}>
                  {t.food}
                </Link>
                <Link href="/offers" className={`sd-header-nav-link ${isPathActive("/offers") ? "is-active" : ""}`}>
                  {t.offers}
                </Link>
              </div>

              <div className="sd-header-utilities">
                <div className="sd-lang-group sd-desktop-only" role="group" aria-label={t.nav.langLabel}>
                  {(
                    [
                      { code: "en", label: "EN" },
                      { code: "hi", label: "हि" },
                      { code: "mr", label: "मरा" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      className={`sd-lang-btn ${locale === item.code ? "is-active" : ""}`}
                      onClick={() => void handleSwitchLocale(item.code)}
                      aria-pressed={locale === item.code}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {currentUser && (
                  <div ref={notifRef} className="sd-notif-wrap">
                    <button
                      type="button"
                      className="sd-notif-btn"
                      onClick={() => void handleOpenNotifications()}
                      aria-label={`${t.nav.notifications}${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
                      aria-expanded={isNotifOpen}
                    >
                      <CategoryIcon name="bell" size={18} />
                      {unreadCount > 0 && (
                        <span className="sd-notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
                      )}
                    </button>

                    {isNotifOpen && (
                      <div className="sd-notif-dropdown" role="dialog" aria-label={t.nav.notifications}>
                        <div className="sd-notif-head">
                          <strong style={{ fontSize: 13 }}>{t.nav.notifications}</strong>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={() => void handleMarkAllRead()}
                              style={{
                                border: 0,
                                background: "transparent",
                                color: "var(--sd-deep-olive)",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {t.nav.markAllRead}
                            </button>
                          )}
                        </div>
                        <div className="sd-notif-list">
                          {notifications.length === 0 ? (
                            <p style={{ margin: 0, padding: "16px 14px", fontSize: 13, color: "var(--sd-muted)", textAlign: "center" }}>
                              {t.nav.noNotifications}
                            </p>
                          ) : (
                            notifications.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                className={`sd-notif-item ${!n.isRead ? "is-unread" : ""}`}
                                onClick={() => void handleMarkNotificationRead(n)}
                              >
                                <strong style={{ fontSize: 13, color: "var(--sd-ink)" }}>{n.title}</strong>
                                <span style={{ fontSize: 12, color: "var(--sd-muted)", lineHeight: 1.4 }}>{n.message}</span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {currentUser ? (
                  <div ref={accountMenuRef} className="sd-header-account-wrap">
                    <button
                      type="button"
                      className="sd-header-login-btn"
                      onClick={() => setIsAccountMenuOpen((o) => !o)}
                      aria-expanded={isAccountMenuOpen}
                      aria-haspopup="menu"
                    >
                      <span className="sd-header-avatar-chip" aria-hidden="true">
                        {currentUser.fullName ? currentUser.fullName.charAt(0).toUpperCase() : "U"}
                      </span>
                      <span>{currentUser.fullName.split(" ")[0]}</span>
                      <span aria-hidden="true" style={{ fontSize: 10 }}>
                        {isAccountMenuOpen ? "▲" : "▼"}
                      </span>
                    </button>

                    {isAccountMenuOpen && (
                      <div className="sd-account-dropdown" role="menu" aria-label={t.nav.account}>
                        <div className="sd-account-dropdown-head">
                          <strong>{currentUser.fullName}</strong>
                          <span>{currentUser.email}</span>
                        </div>

                        <Link href="/account" role="menuitem" className="sd-account-dropdown-item">
                          <span>{t.nav.account}</span>
                        </Link>
                        <Link href="/saved" role="menuitem" className="sd-account-dropdown-item">
                          <span>{t.nav.saved}</span>
                        </Link>
                        <Link href="/orders" role="menuitem" className="sd-account-dropdown-item">
                          <span>{t.nav.orders}</span>
                        </Link>
                        <Link href="/merchant" role="menuitem" className="sd-account-dropdown-item">
                          <span>{t.nav.merchant}</span>
                        </Link>
                        <Link href="/wholesale" role="menuitem" className="sd-account-dropdown-item">
                          <span>{t.nav.wholesale}</span>
                        </Link>
                        {hasRole(currentUser, "ADMIN") && (
                          <Link
                            href="/admin"
                            role="menuitem"
                            className="sd-account-dropdown-item"
                            style={{ color: "var(--sd-success)", fontWeight: 700 }}
                          >
                            <span>{t.nav.admin}</span>
                          </Link>
                        )}
                        <Link href="/settings" role="menuitem" className="sd-account-dropdown-item">
                          <span>{t.nav.settings}</span>
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="sd-account-dropdown-item is-danger"
                        >
                          <span>{t.nav.logout}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link href="/login" className="sd-header-login-btn">
                    {t.nav.login}
                  </Link>
                )}
              </div>
            </nav>
          </div>
        </header>
      )}

      {isDrawerOpen && (
        <button
          type="button"
          className="sd-drawer-backdrop"
          aria-label={t.nav.closeMenu}
          onClick={() => setIsDrawerOpen(false)}
        />
      )}

      <aside
        ref={drawerRef}
        id="sahidukkaan-navigation-drawer"
        className={`sd-drawer ${isDrawerOpen ? "is-open" : ""}`}
        aria-label="SahiDukkaan navigation drawer"
        aria-hidden={!isDrawerOpen}
      >
        <div className="sd-drawer-head">
          <BrandLogo href="/" variant="header" size="sm" onClick={() => setIsDrawerOpen(false)} />
          <button
            type="button"
            className="sd-drawer-close"
            onClick={() => {
              setIsDrawerOpen(false);
              requestAnimationFrame(() => triggerRef.current?.focus());
            }}
            aria-label={t.nav.closeMenu}
          >
            ×
          </button>
        </div>

        <div className="sd-drawer-account">
          {currentUser ? (
            <Link href="/account" onClick={() => setIsDrawerOpen(false)} className="sd-drawer-user-card">
              <div className="sd-drawer-user-avatar">
                {currentUser.fullName ? currentUser.fullName.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="sd-drawer-user-meta">
                <strong>{currentUser.fullName}</strong>
                <span>{t.nav.account} →</span>
              </div>
            </Link>
          ) : (
            <div className="sd-drawer-guest">
              <div className="sd-drawer-auth-row">
                <Link href="/login" onClick={() => setIsDrawerOpen(false)} className="sd-drawer-btn-login">
                  {t.nav.login}
                </Link>
                <Link href="/signup" onClick={() => setIsDrawerOpen(false)} className="sd-drawer-btn-signup">
                  {t.nav.signup}
                </Link>
              </div>
            </div>
          )}
        </div>

        <p className="sd-drawer-section-label">{t.drawer.discover}</p>
        <nav className="sd-drawer-nav" aria-label={t.drawer.discover}>
          {customerNavigation.map((item) => {
            const active = isPathActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sd-drawer-nav-item ${active ? "is-active" : ""}`}
                onClick={() => setIsDrawerOpen(false)}
                tabIndex={isDrawerOpen ? 0 : -1}
              >
                <span className="sd-drawer-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <p className="sd-drawer-section-label">{t.drawer.partners}</p>
        <nav className="sd-drawer-nav" aria-label={t.drawer.partners}>
          {workspaceNavigation.map((item) => {
            const active = isPathActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sd-drawer-nav-item ${active ? "is-active" : ""}`}
                onClick={() => setIsDrawerOpen(false)}
                tabIndex={isDrawerOpen ? 0 : -1}
              >
                <span className="sd-drawer-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}

          {hasRole(currentUser, "ADMIN") && (
            <Link
              href="/admin"
              className={`sd-drawer-nav-item ${isPathActive("/admin") ? "is-active" : ""}`}
              onClick={() => setIsDrawerOpen(false)}
              tabIndex={isDrawerOpen ? 0 : -1}
            >
              <span className="sd-drawer-nav-icon" aria-hidden="true">
                🛡️
              </span>
              <span>{t.nav.admin}</span>
            </Link>
          )}
        </nav>

        <p className="sd-drawer-section-label">{t.drawer.accountSupport}</p>
        <nav className="sd-drawer-nav" aria-label={t.drawer.accountSupport}>
          {systemNavigation.map((item) => {
            const active = isPathActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sd-drawer-nav-item ${active ? "is-active" : ""}`}
                onClick={() => setIsDrawerOpen(false)}
                tabIndex={isDrawerOpen ? 0 : -1}
              >
                <span className="sd-drawer-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <p className="sd-drawer-section-label">{t.drawer.legal}</p>
        <nav className="sd-drawer-nav" aria-label={t.drawer.legal}>
          {legalNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`sd-drawer-nav-item ${isPathActive(item.href) ? "is-active" : ""}`}
              onClick={() => setIsDrawerOpen(false)}
              tabIndex={isDrawerOpen ? 0 : -1}
            >
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sd-drawer-footer" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>{t.nav.langLabel}</span>
            <div className="sd-lang-group" role="group" aria-label={t.nav.langLabel}>
              {(
                [
                  { code: "en", label: "EN" },
                  { code: "hi", label: "हि" },
                  { code: "mr", label: "मरा" },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  className={`sd-lang-btn ${locale === item.code ? "is-active" : ""}`}
                  onClick={() => void handleSwitchLocale(item.code)}
                  aria-pressed={locale === item.code}
                  tabIndex={isDrawerOpen ? 0 : -1}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      <div className="app-shell-content">{children}</div>

      {!isAuthPage && (
        <footer className="sd-global-footer">
          <div className="sd-global-footer-inner">
            <BrandLogo href="/" variant="header" size="sm" />

            <nav className="sd-footer-links" aria-label="Footer links">
              <Link href="/explore">{t.nav.explore}</Link>
              <Link href="/categories">{t.nav.categories}</Link>
              <Link href="/food">{t.nav.food}</Link>
              <Link href="/offers">{t.nav.offers}</Link>
              <Link href="/business/new">{t.nav.listBusiness}</Link>
              <Link href="/merchant">{t.nav.merchant}</Link>
              <Link href="/about">{t.footer.about}</Link>
              <Link href="/contact">{t.footer.contact}</Link>
              <Link href="/privacy">{t.footer.privacy}</Link>
              <Link href="/terms">{t.footer.terms}</Link>
              <Link href="/refund-policy">{t.footer.refund}</Link>
              <Link href="/grievance">{t.footer.grievance}</Link>
            </nav>
          </div>

          <div className="sd-footer-bottom">
            <span>© {new Date().getFullYear()} {t.footer.rightsNotice}</span>
            <span>{t.footer.tagline}</span>
          </div>
        </footer>
      )}

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        onLocationChange={(next) => setLocationState(next)}
      />
    </>
  );
}