import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase.js';
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, onSnapshot, query, where, getDoc, doc } from "firebase/firestore";
import { sortData, paginate } from '../helpers.js';

const PAGE_SIZE = 10;

export default function DashboardApp() {
  const [currentUserEmail, setCurrentUserEmail] = useState(null);
  const [userInitial, setUserInitial] = useState('?');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('view-discover');
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  // Discover state
  const [catalogCache, setCatalogCache] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);

  // Borrowings state
  const [myTransCache, setMyTransCache] = useState([]);
  const [transPage, setTransPage] = useState(1);
  const [transSort, setTransSort] = useState({ key: 'issueDate', asc: false });

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.href = 'index.html';
      } else {
        setCurrentUserEmail(user.email);
        setUserInitial(user.email.charAt(0).toUpperCase());

        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          let role = '';
          if (userDoc.exists()) role = userDoc.data().role;
          if (role === 'admin' || user.email.toLowerCase() === 'tanishkokane2006@gmail.com') {
            window.location.href = 'admin.html';
          }
        } catch (e) {}

        setupRealtimeListeners(user.email);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  const setupRealtimeListeners = (email) => {
    onSnapshot(collection(db, "books"), (snapshot) => {
      const cache = [];
      snapshot.forEach((docSnap) => {
        const b = docSnap.data();
        let av = b.availableCopies;
        if (av === undefined) av = b.totalCopies;
        cache.push({ docId: docSnap.id, title: b.title, author: b.author, genre: b.genre, tCopies: b.totalCopies, av });
      });
      setCatalogCache(cache);
    });

    onSnapshot(query(collection(db, "transactions"), where("memberId", "==", email)), snap => {
      const cache = [];
      snap.forEach(d => cache.push({ id: d.id, ...d.data() }));
      setMyTransCache(cache);
    });
  };

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute('data-theme');
    const target = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('theme', target);
    setTheme(target);
  };

  const handleLogout = () => signOut(auth);

  const getFilteredCatalog = () => {
    return catalogCache.filter(b => {
      if (availableOnly && b.av <= 0) return false;
      if (!searchQuery) return true;
      const qt = searchQuery.toLowerCase();
      return (b.title.toLowerCase().includes(qt) || b.author.toLowerCase().includes(qt) || (b.genre && b.genre.toLowerCase().includes(qt)));
    });
  };

  const getSortedAndPaginatedTrans = () => {
    const sorted = sortData([...myTransCache], transSort.key, transSort.asc);
    return paginate(sorted, PAGE_SIZE, transPage);
  };

  const handleSortTrans = (key) => {
    setTransSort(prev => ({
      key,
      asc: prev.key === key ? !prev.asc : true
    }));
  };

  const renderSortIcon = (key) => {
    if (transSort.key === key) return transSort.asc ? " ⬆️" : " ⬇️";
    return "";
  };

  const filteredCatalog = getFilteredCatalog();
  const paginatedTrans = getSortedAndPaginatedTrans();
  const totalTransPages = Math.ceil(myTransCache.length / PAGE_SIZE) || 1;

  return (
    <>
      <div id="toast-container" className="toast-container"></div>
      <div className="app-layout">
        <aside className={`sidebar institute-panel ${sidebarOpen ? 'open' : ''}`} style={{ borderRadius: 0, borderRight: '1px solid var(--border-color)', borderBottom: 'none', borderTop: 'none', borderLeft: 'none' }}>
          <div className="sidebar-header">
            <div className="sidebar-brand">
              <svg className="svg-icon" style={{ color: 'var(--primary-color)', width: '28px', height: '28px' }} viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>
              Institute Library
            </div>
          </div>
          <nav className="sidebar-nav" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
            <a href="#" className={`nav-item ${activeTab === 'view-discover' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); setActiveTab('view-discover'); setSidebarOpen(false); }}>
              <svg className="svg-icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
              Browse Catalog
            </a>
            <a href="#" className={`nav-item ${activeTab === 'view-borrowings' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); setActiveTab('view-borrowings'); setSidebarOpen(false); }}>
              <svg className="svg-icon" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Personal Ledger
            </a>
          </nav>
          <div className="sidebar-footer">
            <button id="logout-btn" className="btn btn-outline" style={{ width: '100%', justifyContent: 'center' }} onClick={handleLogout}>End Session</button>
          </div>
        </aside>

        <main className="main-content">
          <header className="page-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <button className="hamburger-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
                <svg className="svg-icon" viewBox="0 0 24 24"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
              </button>
              <h1 className="page-title">{activeTab === 'view-discover' ? 'Browse Catalog' : 'Personal Ledger'}</h1>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
              <button className="theme-toggle" onClick={toggleTheme}>
                <svg className="svg-icon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
              </button>
              <div className="user-profile">
                <div className="avatar-circle">{userInitial}</div>
                <div className="user-details">
                  <span className="user-email">{currentUserEmail || 'Loading...'}</span>
                  <span className="user-role badge badge-primary" style={{ alignSelf: 'flex-start' }}>Student/Faculty</span>
                </div>
              </div>
            </div>
          </header>

          {activeTab === 'view-discover' && (
            <div className="view-section active">
              <div className="institute-panel" style={{ padding: '1.5rem', marginBottom: '2.5rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input type="text" className="form-control" placeholder="Search by academic title, author, or discipline..." style={{ flex: 1, minWidth: '250px' }} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem' }}>
                  <input type="checkbox" style={{ width: '1rem', height: '1rem', accentColor: 'var(--primary-color)' }} checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} /> In-Stock Only
                </label>
              </div>

              <div className="books-grid">
                {catalogCache.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', gridColumn: '1/-1' }}>Loading library catalog...</p>
                ) : filteredCatalog.length === 0 ? (
                  <p style={{ gridColumn: '1/-1', padding: '2rem', textAlign: 'center' }}>No matching assets found.</p>
                ) : (
                  filteredCatalog.map(book => (
                    <div className="book-card" key={book.docId} onClick={() => setSelectedBook(book)}>
                      <div className="book-cover">
                        <svg className="svg-icon" viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>
                      </div>
                      <div className="book-info">
                        <h3 className="book-title">{book.title}</h3>
                        <p className="book-author">{book.author}</p>
                        <div className="book-badges">
                          <span className="badge badge-primary">{book.genre || 'General'}</span>
                          <span className={`badge ${book.av > 0 ? "badge-success" : "badge-danger"}`}>
                            {book.av > 0 ? "In-Stock: " + book.av : "Depleted"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'view-borrowings' && (
            <div className="view-section active">
              <div className="institute-panel" style={{ padding: '2.5rem' }}>
                <h2 style={{ marginBottom: '2rem', fontSize: '1.5rem' }}>My Circulation Ledger</h2>
                <div className="table-wrapper">
                  <div className="table-responsive">
                    <table>
                      <thead>
                        <tr>
                          <th className="sortable" onClick={() => handleSortTrans('bookTitle')}>Asset Title<span className="sort-icon">{renderSortIcon('bookTitle')}</span></th>
                          <th className="sortable" onClick={() => handleSortTrans('issueDate')}>Checked Out<span className="sort-icon">{renderSortIcon('issueDate')}</span></th>
                          <th className="sortable" onClick={() => handleSortTrans('dueDate')}>Expected Return<span className="sort-icon">{renderSortIcon('dueDate')}</span></th>
                          <th className="sortable" onClick={() => handleSortTrans('returnDate')}>Cleared On<span className="sort-icon">{renderSortIcon('returnDate')}</span></th>
                          <th className="sortable" onClick={() => handleSortTrans('status')}>Status<span className="sort-icon">{renderSortIcon('status')}</span></th>
                          <th>Penalty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myTransCache.length === 0 ? (
                          <tr><td colSpan="6" style={{ padding: '2rem', textAlign: 'center' }}>Loading ledger...</td></tr>
                        ) : paginatedTrans.length === 0 ? (
                          <tr><td colSpan="6" style={{ padding: '2rem', textAlign: 'center' }}>No active or past ledger events.</td></tr>
                        ) : (
                          paginatedTrans.map(trans => (
                            <tr key={trans.id}>
                              <td><strong>{trans.bookTitle}</strong></td>
                              <td>{trans.issueDate}</td>
                              <td>{trans.dueDate}</td>
                              <td>{trans.returnDate || '-'}</td>
                              <td><span className={`badge ${trans.status === 'returned' ? 'badge-success' : 'badge-warning'}`}>{trans.status}</span></td>
                              <td><strong style={{ color: 'var(--danger-color)' }}>{trans.fineAmount > 0 ? `₹${trans.fineAmount}` : "-"}</strong></td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="pagination">
                  <button className="page-btn" disabled={transPage === 1} onClick={() => setTransPage(p => p - 1)}>&lt;</button>
                  <span style={{ fontWeight: 500 }}>Page {transPage} of {totalTransPages}</span>
                  <button className="page-btn" disabled={transPage === totalTransPages} onClick={() => setTransPage(p => p + 1)}>&gt;</button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedBook && (
        <div className="modal-overlay active">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.5rem' }}>Asset Information</h2>
              <button className="modal-close" onClick={() => setSelectedBook(null)}>&times;</button>
            </div>
            <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
              <div className="book-cover" style={{ width: '140px', height: '200px', borderRadius: 'var(--radius-md)', flexShrink: 0 }}>
                <svg className="svg-icon" viewBox="0 0 24 24" style={{ width: '48px', height: '48px' }}><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>
              </div>
              <div style={{ flex: 1, minWidth: '200px' }}>
                <h3 style={{ fontSize: '1.5rem', marginBottom: '0.25rem', color: 'var(--text-primary)', lineHeight: 1.2 }}>{selectedBook.title}</h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '1rem' }}>{selectedBook.author}</p>
                <div style={{ background: 'var(--bg-color)', padding: '1.25rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem', fontSize: '0.95rem' }}>
                  <p style={{ marginBottom: '0.75rem' }}><strong>Discipline:</strong> <span className="badge badge-primary" style={{ float: 'right' }}>{selectedBook.genre || 'N/A'}</span></p>
                  <p style={{ marginBottom: '0.75rem' }}><strong>Global Inventory:</strong> <span style={{ float: 'right', fontWeight: 600 }}>{selectedBook.tCopies}</span></p>
                  <p style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.75rem' }}><strong>Currently Available:</strong> <span style={{ float: 'right', fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary-color)' }}>{selectedBook.av > 0 ? selectedBook.av : '0 (Depleted)'}</span></p>
                </div>
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '1rem' }}>To borrow this asset, please present your academic ID at the circulation desk.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
