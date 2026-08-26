"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SearchExperience from "@/components/SearchExperience";

const discovery = [
  ["🍽", "Food"],
  ["💪", "Fitness"],
  ["🏥", "Health"],
  ["⛽", "Petrol"],
  ["🏛", "Public services"],
  ["🚆", "Transport"],
];

export default function HomePage() {
  const [fullName, setFullName] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("sahidukkaan_token")?.trim();
    const storedUser = localStorage.getItem("sahidukkaan_user");

    if (!token || !storedUser) return;

    try {
      const user = JSON.parse(storedUser) as { fullName?: unknown };

      if (typeof user.fullName === "string" && user.fullName.trim()) {
        setFullName(user.fullName);
      }
    } catch {
    }
  }, []);

  function handleLogout() {
    localStorage.removeItem("sahidukkaan_token");
    localStorage.removeItem("sahidukkaan_user");
    setFullName(null);
    window.location.href = "/login";
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="/">Sahi<span>Dukkaan</span></a>
        <nav>
          <a href="#discover">Discover</a>
          <a href="#businesses">For businesses</a>
          {fullName ? (
            <>
              <span className="login-button">{fullName}</span>
              <button type="button" className="login-button" onClick={handleLogout}>Log out</button>
            </>
          ) : <Link className="login-button" href="/login">Log in</Link>}
        </nav>
      </header>

      <section className="hero">
        <div className="location-chip"><span>⌖</span> Near you <span className="location-muted">· Location can be changed</span></div>
        <p className="greeting">Hey 👋 What are you looking for today?</p>
        <h1>Find the right place,<br /><em>right around you.</em></h1>
        <p className="hero-copy">
          Discover useful local businesses, public services and places — with quality, distance and trust made easy to understand.
        </p>
      </section>

      <section className="discovery" id="discover">
        <div className="step-badge">1</div>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Explore by category</p>
            <h2>What do you need?</h2>
          </div>
          <p>Start with a category or just tell us naturally.</p>
        </div>
        <div className="category-grid">
          {discovery.map(([icon, label]) => (
            <button className="category-card" key={label}>
              <span>{icon}</span>
              <strong>{label}</strong>
              <small>Explore nearby</small>
            </button>
          ))}
        </div>
      </section>

      <section className="search-section">
        <div className="step-badge">2</div>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Or search directly</p>
          </div>
        </div>
        <SearchExperience />
      </section>

      <section className="owner-banner" id="businesses">
        <div>
          <p className="eyebrow">For local businesses</p>
          <h2>Make your business easier to find.</h2>
          <p>Claim your presence, keep information accurate and reach nearby customers.</p>
        </div>
        <button>List your business</button>
      </section>

      <footer>
        <strong>SahiDukkaan</strong>
        <span>Discover better. Nearby.</span>
      </footer>
    </main>
  );
}
