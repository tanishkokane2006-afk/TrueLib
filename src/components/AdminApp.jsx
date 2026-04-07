import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { setBooks } from '../store/slices/bookSlice';
import { setUsers, setCurrentUser, setUserRole } from '../store/slices/userSlice';
import { setTransactions } from '../store/slices/transactionSlice';
import { setTheme, toggleSidebar, setSidebarOpen, setActiveTab } from '../store/slices/uiSlice';
import { auth, db } from '../firebase.js';
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, onSnapshot, getDoc, doc, setDoc, deleteDoc, updateDoc, addDoc, query, where, getDocs } from "firebase/firestore";
import { showToast, sortData, paginate } from '../helpers.js';

const GAS_URL = "https://script.google.com/macros/s/AKfycbwcBaI5f-qA1IOxEDAVbQWxsdiAsrensoLoldd00aHD49TxGvEGfO6UkIxjbZUn1WjGPw/exec";
const PAGE_SIZE = 10;

export default function AdminApp() {
  const dispatch = useDispatch();
  
  // Redux State
  const { booksCache, stats } = useSelector(state => state.books);
  const { usersCache, currentUser, userInitial, role } = useSelector(state => state.users);
  const { transCache, overdueCache } = useSelector(state => state.transactions);
  const { theme, sidebarOpen, activeTab } = useSelector(state => state.ui);

  const currentUserEmail = currentUser?.email;

  // Pagination & Sorting (Keeping local for now as they are view-specific)
  const [booksState, setBooksState] = useState({ page: 1, sort: { key: 'title', asc: true } });
  const [usersState, setUsersState] = useState({ page: 1, sort: { key: 'email', asc: true } });
  const [transState, setTransState] = useState({ page: 1, sort: { key: 'issueDate', asc: false }, search: '', status: '' });
  const [overdueState, setOverdueState] = useState({ page: 1, sort: { key: 'memberId', asc: true } });

  // Modals & UI States
  const [circTab, setCircTab] = useState('issue');
  const [bookModal, setBookModal] = useState({ isOpen: false, data: null });
  const [memberModal, setMemberModal] = useState({ isOpen: false, data: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Sheet Sync State
  const [sheetData, setSheetData] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [sheetHeaders, setSheetHeaders] = useState(["Action Required: Deploy webhook to populate"]);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (!user) { window.location.href = 'index.html'; return; }
      
      dispatch(setCurrentUser({ email: user.email, uid: user.uid }));
      
      try {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        let userRole = ''; if(userDoc.exists()) userRole = userDoc.data().role;
        if(userRole !== 'admin' && user.email.toLowerCase() !== 'tanishkokane2006@gmail.com') {
          alert("Unauthorized Scope Isolation.");
          window.location.href = 'dashboard.html';
        } else {
          dispatch(setUserRole(userRole || 'admin'));
          setupAdminListeners();
        }
      } catch(e) { window.location.href = 'dashboard.html'; }
    });

    return () => unsubscribeAuth();
  }, [dispatch]);

  const setupAdminListeners = () => {
    onSnapshot(collection(db, "books"), snap => {
      let cache = [];
      snap.forEach(d => {
        const b = d.data(); let av = b.availableCopies; if(av === undefined) av = b.totalCopies;
        cache.push({ id: d.id, bookId: b.bookId || d.id.substring(0,6), title: b.title, author: b.author, genre: b.genre, totalCopies: b.totalCopies, availableCopies: av });
      });
      dispatch(setBooks(cache));
    });

    onSnapshot(collection(db, "users"), snap => {
      let cache = [];
      snap.forEach(d => cache.push({ id: d.id, ...d.data() }));
      dispatch(setUsers(cache));
    });

    onSnapshot(collection(db, "transactions"), snap => {
      let trans = [];
      snap.forEach(d => {
        const t = { id: d.id, ...d.data() }; 
        trans.push(t);
      });
      dispatch(setTransactions(trans));
    });
  };

  const handleToggleTheme = () => {
    const target = theme === 'dark' ? 'light' : 'dark';
    dispatch(setTheme(target));
  };

  const handleSort = (stateObj, setStateFunc, key) => {
    setStateFunc(prev => ({
      ...prev,
      sort: { key, asc: prev.sort.key === key ? !prev.sort.asc : true }
    }));
  };

  const renderSortIcon = (stateObj, key) => {
    if (stateObj.sort.key === key) return stateObj.sort.asc ? " ⬆️" : " ⬇️";
    return "";
  };

  // Forms and Actions
  const handleToggleSuspend = async (user) => {
    const newStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      await updateDoc(doc(db, "users", user.id), { status: newStatus });
      showToast("Status override executed", "success");
    } catch(err) { showToast(err.message, "error"); }
  };

  const handleDeleteBook = async (id) => {
    if(window.confirm("Confirm extreme overriding deletion of institutional asset?")) {
      try {
        await deleteDoc(doc(db, "books", id));
        showToast("Erased Database Asset");
      } catch(err) { showToast(err.message, "error"); }
    }
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.target);
    const bId = formData.get('bId');
    const total = parseInt(formData.get('bTotal'));
    const data = {
      bookId: bId, title: formData.get('bTitle'), author: formData.get('bAuthor'),
      genre: formData.get('bGenre'), totalCopies: total
    };

    try {
      if(bookModal.data?.id) {
        const diff = total - bookModal.data.totalCopies;
        await updateDoc(doc(db, "books", bookModal.data.id), { 
          ...data, 
          availableCopies: bookModal.data.availableCopies + diff 
        });
        showToast("Asset metadata modified", "success");
      } else {
        await setDoc(doc(db, "books", bId), { ...data, availableCopies: total, createdAt: new Date() });
        showToast("Formulated new asset catalog record", "success");
      }
      setBookModal({ isOpen: false, data: null });
    } catch(err) { showToast(err.message, "error"); } 
    finally { setIsSubmitting(false); }
  };

  const handleSeedBooks = async () => {
    setIsSubmitting(true);
    const samples = [
        { bookId: "CS101", title: "Introduction to Algorithms", author: "Thomas H. Cormen", genre: "Computer Science", totalCopies: 5, availableCopies: 5 },
        { bookId: "MA201", title: "Advanced Engineering Mathematics", author: "Erwin Kreyszig", genre: "Mathematics", totalCopies: 3, availableCopies: 3 },
        { bookId: "PH301", title: "University Physics", author: "Young and Freedman", genre: "Physics", totalCopies: 4, availableCopies: 4 }
    ];
    try {
        for(let b of samples) { await setDoc(doc(db, "books", b.bookId), { ...b, createdAt: new Date() }); }
        showToast("Sample institutional payload generated correctly.", "success");
    } catch(e) { showToast(e.message, "error"); } finally { setIsSubmitting(false); }
  };

  const handleIssueBook = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const formData = new FormData(e.target);
      const memberName = formData.get('memberName');
      const memberId = formData.get('memberId');
      const docId = formData.get('bookDocId');
      const bookId = booksCache.find(b => b.id === docId)?.bookId;
      const bookTitle = booksCache.find(b => b.id === docId)?.title;
      const issueDate = formData.get('issueDate');
      const dueDate = formData.get('dueDate');

      if(!docId) throw new Error("Asset unregistered");

      const bSnap = await getDoc(doc(db, "books", docId)); 
      if(!bSnap.exists()) throw new Error("Asset voided");
      let av = bSnap.data().availableCopies; if(av===undefined) av = bSnap.data().totalCopies;
      if(av<=0) throw new Error("Inventory depleted");

      await updateDoc(doc(db, "books", docId), { availableCopies: av - 1 });
      await addDoc(collection(db, "transactions"), { memberName, memberId, bookId, firestoreDocId: docId, bookTitle, issueDate, dueDate, status: "issued", createdAt: new Date() });

      if(GAS_URL !== "YOUR_APP_SCRIPT_URL_HERE") {
        fetch(GAS_URL, { method: 'POST', body: JSON.stringify({ action: 'issue', bookTitle, bookId, memberName, memberId, dueDate, returnDate: '', fineAmount: 0 }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, mode: 'no-cors' });
      }

      showToast("Handover clearance successful. Compiling print ticket...");
      e.target.reset();
    } catch(err) { showToast(err.message, "error"); }
    finally { setIsSubmitting(false); }
  };

  const handleReturnBook = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const formData = new FormData(e.target);
      const m = formData.get('returnMemberId');
      const b = formData.get('returnBookId');
      const ret = formData.get('returnDate');

      const qs = await getDocs(query(collection(db, "transactions"), where("memberId","==",m), where("bookId","==",b), where("status","==","issued")));
      if(qs.empty) throw new Error("No tracking logic points found");

      const tDoc = qs.docs[0]; const tData = tDoc.data();
      let fine = 0; const rObj = new Date(ret), dueObj = new Date(tData.dueDate); rObj.setHours(0,0,0,0); dueObj.setHours(0,0,0,0);
      if(rObj.getTime() > dueObj.getTime()) fine = Math.ceil((rObj.getTime()-dueObj.getTime())/(1000*3600*24)) * 2;

      const bSnap = await getDoc(doc(db, "books", tData.firestoreDocId));
      if(bSnap.exists()) { 
        let av = bSnap.data().availableCopies; if(av===undefined) av=bSnap.data().totalCopies; 
        await updateDoc(doc(db, "books", tData.firestoreDocId), { availableCopies: av + 1 }); 
      }

      await updateDoc(doc(db, "transactions", tDoc.id), { status: "returned", returnDate: ret, fineAmount: fine });

      if(GAS_URL !== "YOUR_APP_SCRIPT_URL_HERE") {
        fetch(GAS_URL, { method: 'POST', body: JSON.stringify({ action: 'return', bookTitle: tData.bookTitle, bookId: tData.bookId, memberName: tData.memberName, memberId: tData.memberId, dueDate: tData.dueDate, returnDate: ret, fineAmount: fine }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, mode: 'no-cors' });
      }

      showToast(fine > 0 ? `Penalty Calculated: ₹${fine}` : "Cleared check-in flawlessly", fine > 0 ? "error" : "success");
      e.target.reset();
    } catch(err) { showToast(err.message, "error"); }
    finally { setIsSubmitting(false); }
  };

  const handleMemberSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.target);
    const email = formData.get('mEmail').toLowerCase();
    const data = {
      name: formData.get('mName'),
      email: email,
      role: formData.get('mRole'),
      status: formData.get('mStatus'),
      modifiedAt: new Date()
    };

    try {
      if(memberModal.data?.id) {
        await updateDoc(doc(db, "users", memberModal.data.id), data);
        showToast("Member identity updated", "success");
      } else {
        // For manual addition, we use a random ID or email-based ID. 
        // Using addDoc for simplicity, as Auth users will have their own UIDs later.
        await addDoc(collection(db, "users"), { ...data, createdAt: new Date() });
        showToast("New member enrolled successfully", "success");
      }
      setMemberModal({ isOpen: false, data: null });
    } catch(err) { showToast(err.message, "error"); } 
    finally { setIsSubmitting(false); }
  };

  const handleSyncSheets = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch(GAS_URL); 
      const data = await res.json(); 
      if(data.error) throw new Error(data.error);
      if(!Array.isArray(data) || data.length === 0) {
        setSheetHeaders([]); setSheetData([]);
      } else {
        setSheetHeaders(Object.keys(data[0]));
        setSheetData(data);
      }
      showToast("External Cloud Sync Established!");
    } catch(err) { showToast("Sync Fatal Error: " + err.message, "error"); } 
    finally { setIsSyncing(false); }
  };

  // Render Helpers
  const sortedTrans = sortData(transCache.filter(t => {
    if(transState.status && t.status !== transState.status) return false;
    if(transState.search) {
      const q = transState.search.toLowerCase();
      return t.memberId.toLowerCase().includes(q) || t.bookTitle.toLowerCase().includes(q);
    }
    return true;
  }), transState.sort.key, transState.sort.asc);
  const paginTrans = paginate(sortedTrans, PAGE_SIZE, transState.page);

  const paginBooks = paginate(sortData([...booksCache], booksState.sort.key, booksState.sort.asc), PAGE_SIZE, booksState.page);
  const paginUsers = paginate(sortData([...usersCache], usersState.sort.key, usersState.sort.asc), PAGE_SIZE, usersState.page);
  const paginOverdue = paginate(sortData([...overdueCache], overdueState.sort.key, overdueState.sort.asc), PAGE_SIZE, overdueState.page);

  return (
    <>
      <div id="toast-container" className="toast-container"></div>
      <div className="app-layout">
        <aside className={`sidebar institute-panel ${sidebarOpen ? 'open': ''}`} style={{borderRadius:0, borderRight:'1px solid var(--border-color)', borderBottom:'none', borderTop:'none', borderLeft:'none'}}>
          <div className="sidebar-header">
            <div className="sidebar-brand">
              <svg className="svg-icon" style={{color:'var(--primary-color)', width:'28px', height:'28px'}} viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
              Library Admin
            </div>
          </div>
          <nav className="sidebar-nav" style={{display:'flex', flexDirection:'column', gap:'0.5rem', flex:1}}>
            <a href="#" className={`nav-item ${activeTab==='view-dashboard'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-dashboard'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"></path><path d="M22 12A10 10 0 0 0 12 2v10z"></path></svg>
              Dashboard Analytics
            </a>
            <a href="#" className={`nav-item ${activeTab==='view-books'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-books'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="12" y1="8" x2="12" y2="16"></line><line x1="8" y1="12" x2="16" y2="12"></line></svg>
              Inventory Management
            </a>
            <a href="#" className={`nav-item ${activeTab==='view-issue-return'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-issue-return'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              Circulation Desk
            </a>
            <a href="#" className={`nav-item ${activeTab==='view-members'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-members'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
              Directory
            </a>
            <a href="#" className={`nav-item ${activeTab==='view-transactions'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-transactions'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
              Transaction Logs
            </a>
            <a href="#" className={`nav-item ${activeTab==='view-overdue'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-overdue'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
              Overdue Alerts
            </a>
            <a href="#" className={`nav-item ${activeTab==='view-sheets'?'active':''}`} onClick={(e)=>{e.preventDefault();dispatch(setActiveTab('view-sheets'));dispatch(setSidebarOpen(false));}}>
              <svg className="svg-icon" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path></svg>
              Cloud Sync
            </a>
          </nav>
          <div className="sidebar-footer">
            <a href="dashboard.html" className="btn btn-outline" style={{width:'100%', justifyContent:'center', textDecoration:'none', marginBottom:'0.75rem'}}>Member Portal</a>
            <button className="btn btn-danger" style={{width:'100%', justifyContent:'center'}} onClick={()=>signOut(auth)}>Logout</button>
          </div>
        </aside>

        <main className="main-content">
          <header className="page-topbar">
            <div style={{display:'flex', alignItems:'center', gap:'1rem'}}>
              <button className="hamburger-btn" onClick={() => dispatch(toggleSidebar())}>
                <svg className="svg-icon" viewBox="0 0 24 24"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
              </button>
              <h1 className="page-title">{activeTab.replace('view-', '').replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</h1>
            </div>
            <div style={{display:'flex', alignItems:'center', gap:'1.5rem'}}>
              <button className="theme-toggle" onClick={handleToggleTheme}>
                <svg className="svg-icon" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              </button>
              <div className="user-profile">
                <div className="avatar-circle">{userInitial}</div>
                <div className="user-details">
                  <span className="user-email">{currentUserEmail || 'Loading...'}</span>
                  <span className="user-role badge badge-primary" style={{alignSelf:'flex-start'}}>Administrator</span>
                </div>
              </div>
            </div>
          </header>

          {activeTab === 'view-dashboard' && (
            <div className="view-section active">
              <div className="stats-grid">
                <div className="stat-card institute-panel" style={{borderLeftColor: 'var(--primary-color)'}}>
                  <h3>{stats.total}</h3><p>Total Units</p>
                </div>
                <div className="stat-card institute-panel" style={{borderLeftColor: 'var(--success-color)'}}>
                  <h3>{stats.available}</h3><p>Total Available</p>
                </div>
                <div className="stat-card institute-panel" style={{borderLeftColor: 'var(--warning-color)'}}>
                  <h3>{stats.issued}</h3><p>Total Issued</p>
                </div>
                <div className="stat-card institute-panel" style={{borderLeftColor: 'var(--secondary-color)'}}>
                  <h3>{stats.members}</h3><p>Total Members</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'view-books' && (
            <div className="view-section active">
              <div className="institute-panel" style={{padding:'2.5rem'}}>
                <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'2rem', flexWrap:'wrap', gap:'1rem'}}>
                  <h2 style={{fontSize:'1.5rem'}}>Inventory Catalog</h2>
                  <div>
                    <button className="btn btn-primary" onClick={() => setBookModal({ isOpen: true, data: null })}>Add New Book</button>
                    <button className="btn btn-outline" style={{marginLeft:'0.5rem'}} onClick={handleSeedBooks} disabled={isSubmitting}>Load Sample Assets</button>
                  </div>
                </div>
                <div className="table-wrapper">
                  <div className="table-responsive">
                    <table>
                      <thead><tr>
                        <th className="sortable" onClick={()=>handleSort(booksState, setBooksState, 'bookId')}>Book ID<span className="sort-icon">{renderSortIcon(booksState, 'bookId')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(booksState, setBooksState, 'title')}>Title<span className="sort-icon">{renderSortIcon(booksState, 'title')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(booksState, setBooksState, 'author')}>Author<span className="sort-icon">{renderSortIcon(booksState, 'author')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(booksState, setBooksState, 'totalCopies')}>Total<span className="sort-icon">{renderSortIcon(booksState, 'totalCopies')}</span></th>
                        <th>Available</th>
                        <th>Actions</th>
                      </tr></thead>
                      <tbody>
                        {paginBooks.length === 0 ? <tr><td colSpan="6" style={{textAlign:'center', padding:'2rem'}}>Loading inventory...</td></tr> : 
                          paginBooks.map(b => (
                            <tr key={b.id}>
                              <td data-label="Book ID">{b.bookId}</td><td data-label="Title"><strong>{b.title}</strong></td>
                              <td data-label="Author">{b.author}</td><td data-label="Total">{b.totalCopies || 0}</td>
                              <td data-label="Available"><span className={`badge ${b.availableCopies>0?'badge-success':'badge-danger'}`}>{b.availableCopies}</span></td>
                              <td data-label="Actions">
                                <div style={{display:'flex', gap:'0.5rem', width: '100%', justifyContent: 'flex-end'}}>
                                  <button className="btn btn-sm btn-outline" onClick={() => setBookModal({isOpen:true, data: b})}>Edit</button>
                                  <button className="btn btn-sm btn-danger" onClick={() => handleDeleteBook(b.id)}>Del</button>
                                </div>
                              </td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="pagination">
                  <button className="page-btn" disabled={booksState.page===1} onClick={()=>setBooksState(p=>({...p, page: p.page-1}))}>&lt;</button>
                  <span style={{fontWeight:500}}>Page {booksState.page} of {Math.ceil(booksCache.length/PAGE_SIZE)||1}</span>
                  <button className="page-btn" disabled={booksState.page===(Math.ceil(booksCache.length/PAGE_SIZE)||1)} onClick={()=>setBooksState(p=>({...p, page: p.page+1}))}>&gt;</button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'view-issue-return' && (
            <div className="view-section active">
              <div className="admin-tabs">
                <button className={`tab-btn ${circTab==='issue'?'active':''}`} onClick={() => setCircTab('issue')}>Issue Asset</button>
                <button className={`tab-btn ${circTab==='return'?'active':''}`} onClick={() => setCircTab('return')}>Return Asset</button>
              </div>
              
              {circTab === 'issue' && (
                <div className="institute-panel" style={{padding:'2.5rem', maxWidth:'650px'}}>
                  <form onSubmit={handleIssueBook}>
                    <div className="form-group">
                      <label>Member Full Name</label>
                      <input type="text" name="memberName" className="form-control" required placeholder="Legal Name" />
                    </div>
                    <div className="form-group">
                      <label>Institutional Email ID</label>
                      <input type="email" name="memberId" className="form-control" required placeholder="user@university.edu" />
                    </div>
                    <div className="form-group">
                      <label>Select Asset</label>
                      <select name="bookDocId" className="form-control" required>
                        <option value="">Select a specific asset...</option>
                        {booksCache.map(b => (
                          <option key={b.id} value={b.id} disabled={b.availableCopies <= 0}>
                            {b.title} {b.availableCopies <= 0 ? '(Depleted)' : `(Stock: ${b.availableCopies})`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{display:'flex', gap:'1.5rem', flexWrap:'wrap', marginBottom:'1.5rem'}}>
                      <div className="form-group" style={{flex:1, marginBottom:0}}>
                        <label>Date of Issue</label>
                        <input type="date" name="issueDate" className="form-control" required defaultValue={new Date().toISOString().split('T')[0]}/>
                      </div>
                      <div className="form-group" style={{flex:1, marginBottom:0}}>
                        <label>Return Expectancy</label>
                        <input type="date" name="dueDate" className="form-control" required defaultValue={() => {const d=new Date(); d.setDate(d.getDate()+7); return d.toISOString().split('T')[0];}}/>
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary" style={{width:'100%', justifyContent:'center'}} disabled={isSubmitting}>Process Checkout</button>
                  </form>
                </div>
              )}

              {circTab === 'return' && (
                <div className="institute-panel" style={{padding:'2.5rem', maxWidth:'650px'}}>
                  <form onSubmit={handleReturnBook}>
                    <div className="form-group">
                      <label>Institutional Email ID</label>
                      <input type="email" name="returnMemberId" className="form-control" required placeholder="user@university.edu" />
                    </div>
                    <div className="form-group">
                      <label>Asset Internal ID</label>
                      <input type="text" name="returnBookId" className="form-control" required placeholder="BK001" />
                    </div>
                    <div className="form-group">
                      <label>Clearance Date</label>
                      <input type="date" name="returnDate" className="form-control" required defaultValue={new Date().toISOString().split('T')[0]} />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{width:'100%', justifyContent:'center'}} disabled={isSubmitting}>Process Check-in</button>
                  </form>
                </div>
              )}
            </div>
          )}

          {activeTab === 'view-members' && (
            <div className="view-section active">
              <div className="institute-panel" style={{padding:'2.5rem'}}>
                <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'2rem', flexWrap:'wrap', gap:'1rem'}}>
                  <h2 style={{fontSize:'1.5rem'}}>Member Directory</h2>
                  <button className="btn btn-primary" onClick={() => setMemberModal({ isOpen: true, data: null })}>Enroll New Member</button>
                </div>
                <div className="table-wrapper">
                  <div className="table-responsive">
                    <table>
                      <thead><tr>
                        <th className="sortable" onClick={()=>handleSort(usersState, setUsersState, 'email')}>Email<span className="sort-icon">{renderSortIcon(usersState, 'email')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(usersState, setUsersState, 'name')}>Name<span className="sort-icon">{renderSortIcon(usersState, 'name')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(usersState, setUsersState, 'role')}>Role<span className="sort-icon">{renderSortIcon(usersState, 'role')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(usersState, setUsersState, 'status')}>State<span className="sort-icon">{renderSortIcon(usersState, 'status')}</span></th>
                        <th>Controls</th>
                      </tr></thead>
                      <tbody>
                        {paginUsers.length === 0 ? <tr><td colSpan="5" style={{textAlign:'center', padding:'2rem'}}>0 Faculty/Student Results</td></tr> :
                          paginUsers.map(u => (
                            <tr key={u.id}>
                              <td data-label="Email"><strong>{u.email||'-'}</strong></td><td data-label="Name">{u.name||'-'}</td>
                              <td data-label="Role"><span className={`badge ${u.role==='admin'?'badge-warning':'badge-success'}`}>{u.role||'member'}</span></td>
                              <td data-label="State"><span className={`badge ${u.status==='suspended'?'badge-danger':'badge-primary'}`}>{u.status||'active'}</span></td>
                              <td data-label="Controls">
                                <div style={{display:'flex', gap:'0.5rem', width: '100%', justifyContent: 'flex-end'}}>
                                  <button className={`btn btn-sm ${u.status==='suspended'?'btn-success':'btn-outline'}`} onClick={()=>handleToggleSuspend(u)}>
                                    {u.status==='suspended' ? 'Activate' : 'Suspend'}
                                  </button>
                                  <button className="btn btn-sm btn-outline" onClick={() => setMemberModal({isOpen:true, data: u})}>Edit</button>
                                </div>
                              </td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="pagination">
                  <button className="page-btn" disabled={usersState.page===1} onClick={()=>setUsersState(p=>({...p, page: p.page-1}))}>&lt;</button>
                  <span style={{fontWeight:500}}>Page {usersState.page} of {Math.ceil(usersCache.length/PAGE_SIZE)||1}</span>
                  <button className="page-btn" disabled={usersState.page===(Math.ceil(usersCache.length/PAGE_SIZE)||1)} onClick={()=>setUsersState(p=>({...p, page: p.page+1}))}>&gt;</button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'view-transactions' && (
            <div className="view-section active">
              <div className="institute-panel" style={{padding:'2.5rem'}}>
                <h2 style={{fontSize:'1.5rem', marginBottom:'2rem'}}>Transactions Ledger</h2>
                <div className="filter-bar">
                  <input type="text" className="form-control" placeholder="Query identity or asset..." style={{flex:1, minWidth:'250px'}} value={transState.search} onChange={e => setTransState(p => ({...p, search: e.target.value, page: 1}))} />
                  <select className="form-control" style={{width:'auto', minWidth:'180px'}} value={transState.status} onChange={e => setTransState(p => ({...p, status: e.target.value, page: 1}))}>
                    <option value="">All Statuses</option>
                    <option value="issued">Outstanding (Issued)</option>
                    <option value="returned">Cleared (Returned)</option>
                  </select>
                </div>
                <div className="table-wrapper">
                  <div className="table-responsive">
                    <table>
                      <thead><tr>
                        <th className="sortable" onClick={()=>handleSort(transState, setTransState, 'issueDate')}>Log Date<span className="sort-icon">{renderSortIcon(transState, 'issueDate')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(transState, setTransState, 'memberId')}>Identity<span className="sort-icon">{renderSortIcon(transState, 'memberId')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(transState, setTransState, 'bookTitle')}>Asset<span className="sort-icon">{renderSortIcon(transState, 'bookTitle')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(transState, setTransState, 'dueDate')}>Expectancy<span className="sort-icon">{renderSortIcon(transState, 'dueDate')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(transState, setTransState, 'status')}>State<span className="sort-icon">{renderSortIcon(transState, 'status')}</span></th>
                        <th>Penalty</th>
                      </tr></thead>
                      <tbody>
                        {paginTrans.length === 0 ? <tr><td colSpan="6" style={{textAlign:'center', padding:'2rem'}}>0 Ledger Events Found</td></tr> :
                          paginTrans.map(t => (
                            <tr key={t.id}>
                              <td data-label="Log Date">{t.issueDate||'-'}</td><td data-label="Identity"><span style={{fontSize:'0.85rem'}}>{t.memberId||'-'}</span></td>
                              <td data-label="Asset"><strong style={{fontSize:'0.95rem'}}>{t.bookTitle||'-'}</strong></td><td data-label="Expectancy">{t.dueDate||'-'}</td>
                              <td data-label="State"><span className={`badge ${t.status==='returned'?'badge-success':'badge-warning'}`} style={{textTransform:'capitalize'}}>{t.status}</span></td>
                              <td data-label="Penalty"><strong style={{color:'var(--danger-color)'}}>{t.fineAmount > 0 ? "₹"+t.fineAmount : "-"}</strong></td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="pagination">
                  <button className="page-btn" disabled={transState.page===1} onClick={()=>setTransState(p=>({...p, page: p.page-1}))}>&lt;</button>
                  <span style={{fontWeight:500}}>Page {transState.page} of {Math.ceil(sortedTrans.length/PAGE_SIZE)||1}</span>
                  <button className="page-btn" disabled={transState.page===(Math.ceil(sortedTrans.length/PAGE_SIZE)||1)} onClick={()=>setTransState(p=>({...p, page: p.page+1}))}>&gt;</button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'view-sheets' && (
            <div className="view-section active">
              <div className="institute-panel" style={{padding:'2.5rem'}}>
                <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:'1rem', marginBottom:'2rem'}}>
                  <h2 style={{fontSize:'1.5rem'}}>Cloud Synchronization Console</h2>
                  <button className="btn btn-outline" onClick={handleSyncSheets} disabled={isSyncing}>{isSyncing ? "Syncing..." : "Fetch Live Payload"}</button>
                </div>
                <p style={{color:'var(--text-secondary)', marginBottom:'2rem', fontSize:'0.9rem'}}>This console queries your external webhook endpoints to visualize the immutable transaction ledger backing up in Google Sheets.</p>
                <div className="table-wrapper" style={{maxHeight: '500px', overflowY:'auto'}}>
                  <div className="table-responsive">
                    <table>
                      <thead><tr>
                        {sheetHeaders.map((h, i) => <th key={i}>{h}</th>)}
                      </tr></thead>
                      <tbody>
                        {sheetData.length === 0 && sheetHeaders.length > 1 ? <tr><td colSpan={sheetHeaders.length}>Sheet is barren.</td></tr> :
                          sheetData.map((row, i) => (
                            <tr key={i}>
                              {sheetHeaders.map((key, j) => <td key={j}>{row[key] || '-'}</td>)}
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'view-overdue' && (
            <div className="view-section active">
              <div className="institute-panel" style={{padding:'2.5rem', borderColor:'var(--danger-color)', background:'rgba(185,28,28,0.03)'}}>
                <h2 style={{fontSize:'1.5rem', color:'var(--danger-color)', marginBottom:'1rem'}}>Urgent Action Required</h2>
                <p style={{color:'var(--text-secondary)', marginBottom:'2rem'}}>Displaying institutional constituents completely out of bounds of the designated rental agreement. Action required instantly.</p>
                <div className="table-wrapper" style={{border:'1px solid rgba(185,28,28,0.2)'}}>
                  <div className="table-responsive">
                    <table>
                      <thead><tr>
                        <th className="sortable" onClick={()=>handleSort(overdueState, setOverdueState, 'memberId')}>Member Account<span className="sort-icon">{renderSortIcon(overdueState, 'memberId')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(overdueState, setOverdueState, 'bookTitle')}>Holding Asset<span className="sort-icon">{renderSortIcon(overdueState, 'bookTitle')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(overdueState, setOverdueState, 'dueDate')}>Expectancy<span className="sort-icon">{renderSortIcon(overdueState, 'dueDate')}</span></th>
                        <th className="sortable" onClick={()=>handleSort(overdueState, setOverdueState, 'daysLate')}>Delinquency Time<span className="sort-icon">{renderSortIcon(overdueState, 'daysLate')}</span></th>
                      </tr></thead>
                      <tbody>
                        {paginOverdue.length === 0 ? <tr><td colSpan="4" style={{textAlign:'center', padding:'2rem'}}>Exceptional integrity. 0 Overdue Assets.</td></tr> :
                          paginOverdue.map((t, i) => (
                            <tr key={i}>
                              <td data-label="Member Account"><strong>{t.memberId||'-'}</strong></td><td data-label="Holding Asset">{t.bookTitle||'-'}</td>
                              <td data-label="Expectancy">{t.dueDate||'-'}</td><td data-label="Delinquency Time"><span className="badge badge-danger">{t.daysLate} Days Penalty</span></td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="pagination">
                  <button className="page-btn" disabled={overdueState.page===1} onClick={()=>setOverdueState(p=>({...p, page: p.page-1}))}>&lt;</button>
                  <span style={{fontWeight:500}}>Page {overdueState.page} of {Math.ceil(overdueCache.length/PAGE_SIZE)||1}</span>
                  <button className="page-btn" disabled={overdueState.page===(Math.ceil(overdueCache.length/PAGE_SIZE)||1)} onClick={()=>setOverdueState(p=>({...p, page: p.page+1}))}>&gt;</button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {bookModal.isOpen && (
        <div className="modal-overlay active">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{fontSize:'1.5rem'}}>{bookModal.data ? 'Modify Asset Attributes' : 'Enroll New Institutional Asset'}</h2>
              <button className="modal-close" onClick={() => setBookModal({ isOpen: false, data: null })}>&times;</button>
            </div>
            <form onSubmit={handleBookSubmit}>
              <div className="form-group">
                <label>Asset ID (SKU)</label>
                <input type="text" name="bId" className="form-control" required placeholder="BK001" defaultValue={bookModal.data?.bookId || ''} />
              </div>
              <div className="form-group">
                <label>Title</label>
                <input type="text" name="bTitle" className="form-control" required placeholder="Academic Title" defaultValue={bookModal.data?.title || ''}/>
              </div>
              <div className="form-group">
                <label>Author</label>
                <input type="text" name="bAuthor" className="form-control" required placeholder="Authoring Body" defaultValue={bookModal.data?.author || ''}/>
              </div>
              <div className="form-group">
                <label>Discipline/Category</label>
                <input type="text" name="bGenre" className="form-control" placeholder="Optional identifier" defaultValue={bookModal.data?.genre || ''}/>
              </div>
              <div className="form-group" style={{marginBottom:'2rem'}}>
                <label>Total Institutional Copies Inventory</label>
                <input type="number" name="bTotal" className="form-control" min="1" required defaultValue={bookModal.data?.totalCopies || ''}/>
              </div>
              <button type="submit" className="btn btn-primary" style={{width:'100%', justifyContent:'center'}} disabled={isSubmitting}>Apply Institutional Changes</button>
            </form>
          </div>
        </div>
      )}
      {memberModal.isOpen && (
        <div className="modal-overlay active">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{fontSize:'1.5rem'}}>{memberModal.data ? 'Update Member Policy' : 'Enroll New Stakeholder'}</h2>
              <button className="modal-close" onClick={() => setMemberModal({ isOpen: false, data: null })}>&times;</button>
            </div>
            <form onSubmit={handleMemberSubmit}>
              <div className="form-group">
                <label>Full Legal Name</label>
                <input type="text" name="mName" className="form-control" required placeholder="Full Name" defaultValue={memberModal.data?.name || ''} />
              </div>
              <div className="form-group">
                <label>Institutional Email Identifier</label>
                <input type="email" name="mEmail" className="form-control" required placeholder="user@university.edu" defaultValue={memberModal.data?.email || ''} />
              </div>
              <div className="form-group">
                <label>Institutional Role</label>
                <select name="mRole" className="form-control" defaultValue={memberModal.data?.role || 'member'}>
                  <option value="member">Student/Faculty (Member)</option>
                  <option value="admin">Institutional Administrator</option>
                </select>
              </div>
              <div className="form-group" style={{marginBottom:'2rem'}}>
                <label>Account Standing</label>
                <select name="mStatus" className="form-control" defaultValue={memberModal.data?.status || 'active'}>
                  <option value="active">Active/Authorized</option>
                  <option value="suspended">Suspended/Revoked</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary" style={{width:'100%', justifyContent:'center'}} disabled={isSubmitting}>Commit Registry Changes</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
