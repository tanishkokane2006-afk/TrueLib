import React, { useState, useEffect } from 'react';
import { auth, db } from '../firebase.js';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { showToast, validateForm } from '../helpers.js';

export default function AuthApp() {
  const [isLoginView, setIsLoginView] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          let role = '';
          if(userDoc.exists()) role = userDoc.data().role;
          if(user.email.toLowerCase() === 'tanishkokane2006@gmail.com') role = 'admin';
          
          if (role === 'admin') window.location.href = 'admin.html';
          else window.location.href = 'dashboard.html';
        } catch(e) { window.location.href = 'dashboard.html'; }
      }
    });
    return () => unsubscribe();
  }, []);

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute('data-theme');
    const target = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', target);
    localStorage.setItem('theme', target);
    setTheme(target);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if(!document.getElementById('login-email').value || !document.getElementById('login-password').value) {
      showToast("Fields required", "error");
      return;
    }

    setIsLoading(true);
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
        showToast("Authentication Denied: " + error.message.replace("Firebase: ", ""), "error");
        setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;

    if(!name || !email || !password) {
      showToast("Fields required", "error");
      return;
    }

    setIsLoading(true);

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        const role = email.toLowerCase() === 'tanishkokane2006@gmail.com' ? 'admin' : 'member';
        await setDoc(doc(db, "users", user.uid), {
            name: name, email: email, role: role, status: 'active', createdAt: new Date()
        });

        showToast("Identity recorded successfully.", "success");
    } catch (error) {
        showToast("Record Error: " + error.message.replace("Firebase: ", ""), "error");
        setIsLoading(false);
    }
  };

  return (
    <>
      <div id="toast-container" className="toast-container"></div>
      <div className="auth-container">
        {isLoginView ? (
          <div className="auth-wrapper" id="login-container">
              <div className="auth-card institute-panel">
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                      <svg className="svg-icon" style={{width: '36px', height: '36px', color: 'var(--primary-color)'}} viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
                      <button className="theme-toggle" onClick={toggleTheme}>
                          {theme === 'dark' ? '☀️' : '🌙'}
                      </button>
                  </div>
                  <div className="auth-header">
                      <h1>Library Portal</h1>
                      <p>Institutional Access Only</p>
                  </div>
                  <form id="login-form" onSubmit={handleLogin}>
                      <div className="form-group">
                          <label htmlFor="login-email">Institutional Email</label>
                          <input type="email" id="login-email" required placeholder="user@university.edu" />
                      </div>
                      <div className="form-group">
                          <label htmlFor="login-password">Passphrase</label>
                          <input type="password" id="login-password" required placeholder="Enter credentials" />
                      </div>
                      <button type="submit" className="btn btn-primary" id="login-btn" style={{width: '100%', marginTop: '1rem'}} disabled={isLoading}>
                          {isLoading ? <><span className="spinner" style={{verticalAlign: 'middle', marginRight: '8px'}}></span> Wait...</> : "Authenticate"}
                      </button>
                  </form>
                  <div style={{textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)'}}>
                      New Faculty/Student? <a href="#" onClick={(e) => { e.preventDefault(); setIsLoginView(false); }} style={{color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'none'}}>Register Identity</a>
                  </div>
              </div>
          </div>
        ) : (
          <div className="auth-wrapper" id="register-container">
              <div className="auth-card institute-panel">
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
                      <svg className="svg-icon" style={{width: '36px', height: '36px', color: 'var(--primary-color)'}} viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
                      <button className="theme-toggle" onClick={toggleTheme}>
                          {theme === 'dark' ? '☀️' : '🌙'}
                      </button>
                  </div>
                  <div className="auth-header">
                      <h1>Record Identity</h1>
                      <p>Library Directory Registration</p>
                  </div>
                  <form id="register-form" onSubmit={handleRegister}>
                      <div className="form-group">
                          <label htmlFor="register-name">Full Name</label>
                          <input type="text" id="register-name" required placeholder="Legal Name" />
                      </div>
                      <div className="form-group">
                          <label htmlFor="register-email">Institutional Email</label>
                          <input type="email" id="register-email" required placeholder="user@university.edu" />
                      </div>
                      <div className="form-group">
                          <label htmlFor="register-password">Passphrase</label>
                          <input type="password" id="register-password" required placeholder="Min 6 characters" />
                      </div>
                      <button type="submit" className="btn btn-primary" id="register-btn" style={{width: '100%', marginTop: '1rem'}} disabled={isLoading}>
                          {isLoading ? <><span className="spinner" style={{verticalAlign: 'middle', marginRight: '8px'}}></span> Wait...</> : "Submit Record"}
                      </button>
                  </form>
                  <div style={{textAlign: 'center', marginTop: '1.5rem', fontSize: '0.85rem', color: 'var(--text-secondary)'}}>
                      Existing Member? <a href="#" onClick={(e) => { e.preventDefault(); setIsLoginView(true); }} style={{color: 'var(--primary-color)', fontWeight: 600, textDecoration: 'none'}}>Return to Login</a>
                  </div>
              </div>
          </div>
        )}
      </div>
    </>
  );
}
