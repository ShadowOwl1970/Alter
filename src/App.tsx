import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import CharacterStudio from "./components/CharacterStudio";
import AuthPanel from "./components/AuthPanel";
import { supabase } from "./lib/supabase";
import "./App.css";

type Page = "Home" | "Studio" | "Showcase" | "Match" | "Messages";

const pages: Page[] = ["Home", "Studio", "Showcase", "Match", "Messages"];

function App() {
  const [activePage, setActivePage] = useState<Page>("Home");
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (mounted) {
          setSession(nextSession);
          setAuthLoading(false);
        }
      }
    );

    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session);
        setAuthLoading(false);
      }
    }).catch((error: unknown) => {
      console.error("Unable to restore Alter session:", error);
      if (mounted) setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (authLoading) {
    return <div className="alter-auth-shell">Loading Alter...</div>;
  }

  if (!session) {
    return <AuthPanel />;
  }

  return (
    <div className="alter-app">
      <header className="topbar">
        <div className="brand">
          <img
            src="/images/alter-logo.png"
            alt="Alter logo"
            className="alter-brand-logo"
          />
          <span>ALTER</span>
        </div>

        <nav className="topnav" aria-label="Main navigation">
          {pages.map((page) => (
            <button
              key={page}
              type="button"
              className={`nav-button ${activePage === page ? "active" : ""}`}
              onClick={() => setActivePage(page)}
            >
              {page}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <span className="development-label">DEVELOPMENT</span>
          <div className="profile-avatar" aria-label="Profile">A</div>
          <button
            type="button"
            className="nav-button"
            onClick={() => void supabase.auth.signOut()}
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="dashboard">
        {activePage === "Home" && (
          <>
            <section className="hero-panel">
              <div className="hero-content">
                <span className="eyebrow">YOUR STORIES BEGIN HERE</span>
                <h1>Every character has a story.</h1>
                <p>
                  Create characters, build worlds, and bring your
                  stories to life through collaborative roleplay.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setActivePage("Studio")}
                >
                  Enter Character Studio
                </button>
              </div>
              <div className="hero-decoration" aria-hidden="true">◆</div>
            </section>

            <div className="dashboard-grid">
              <section className="dashboard-card">
                <div className="card-heading">
                  <h2>Character Studio</h2>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setActivePage("Studio")}
                  >
                    Open Studio
                  </button>
                </div>
                <p>
                  Design your characters, develop their identities,
                  and organize your creations.
                </p>
                <div className="card-placeholder">Your character library</div>
              </section>

              <section className="dashboard-card">
                <div className="card-heading">
                  <h2>Messages</h2>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setActivePage("Messages")}
                  >
                    View Messages
                  </button>
                </div>
                <p>Your roleplay conversations will appear here.</p>
                <div className="empty-state">No conversations yet</div>
              </section>

              <section className="dashboard-card">
                <div className="card-heading">
                  <h2>World Studio</h2>
                  <span className="coming-soon">COMING SOON</span>
                </div>
                <p>
                  Create settings, locations, lore, and connected
                  worlds for your stories.
                </p>
                <div className="card-placeholder">Your worlds</div>
              </section>

              <section className="dashboard-card">
                <div className="card-heading">
                  <h2>Community</h2>
                  <span className="coming-soon">COMING SOON</span>
                </div>
                <p>
                  Discover creators, explore original characters,
                  and find collaborative writing partners.
                </p>
                <div className="empty-state">
                  Community features are in development
                </div>
              </section>
            </div>
          </>
        )}

        {activePage === "Studio" && (
          <div className="content-page">
            <div className="page-heading">
              <span className="eyebrow">YOUR CREATIVE WORKSPACE</span>
              <h1>Studio</h1>
              <p>Everything you create begins here.</p>
            </div>
            <div className="studio-panel">
              <CharacterStudio userId={session.user.id} />
            </div>
          </div>
        )}

        {activePage === "Showcase" && (
          <div className="content-page">
            <div className="page-heading">
              <span className="eyebrow">DISCOVER</span>
              <h1>Showcase</h1>
              <p>Explore characters and worlds shared by the community.</p>
            </div>
            <div className="dashboard-card">
              <div className="empty-state">Community Showcase is coming soon.</div>
            </div>
          </div>
        )}

        {activePage === "Match" && (
          <div className="content-page">
            <div className="page-heading">
              <span className="eyebrow">CONNECT</span>
              <h1>Match</h1>
              <p>Find writers who share your storytelling interests.</p>
            </div>
            <div className="dashboard-card">
              <div className="empty-state">
                Roleplay partner discovery is coming soon.
              </div>
            </div>
          </div>
        )}

        {activePage === "Messages" && (
          <div className="content-page">
            <div className="page-heading">
              <span className="eyebrow">YOUR CONVERSATIONS</span>
              <h1>Messages</h1>
              <p>Roleplay directly inside Alter.</p>
            </div>
            <div className="dashboard-card">
              <div className="empty-state">Native Alter messaging is coming soon.</div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
