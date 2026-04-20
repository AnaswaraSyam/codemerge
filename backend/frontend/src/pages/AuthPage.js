import React, { useState, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { API_URL } from '../config';
import { LogIn, UserPlus } from 'lucide-react';
import './AuthPage.css';

const AuthPage = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const { login } = useContext(AuthContext);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const payload = isLogin ? { email: formData.email, password: formData.password } : formData;

    try {
      const res = await axios.post(`${API_URL}${endpoint}`, payload);
      if (isLogin) {
        login(res.data.user, res.data.token);
      } else {
        setIsLogin(true); // Switch to login after register
        setFormData({ ...formData, password: '' }); 
        alert('Registered successfully! Please log in.');
      }
    } catch (err) {
      const respData = err.response?.data;
      let errMsg = 'An error occurred';
      if (typeof respData === 'string' && respData !== '') {
        errMsg = respData;
      } else if (respData && respData.message) {
        errMsg = respData.message;
      } else if (respData && respData.error) {
        errMsg = respData.error;
      } else if (err.message) {
        errMsg = err.message;
      }
      setError(errMsg);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-glass-panel">
        <div className="auth-header">
          <h2>{isLogin ? 'Welcome Back' : 'Join Us'}</h2>
          <p>{isLogin ? 'Sign in to continue collaborating.' : 'Create an account to start coding together.'}</p>
        </div>

        {error && <div className="auth-error">{typeof error === 'string' ? error : JSON.stringify(error)}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {!isLogin && (
            <div className="input-group">
              <input
                type="text"
                placeholder="Full Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
          )}
          <div className="input-group">
            <input
              type="email"
              placeholder="Email Address"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
            />
          </div>
          <div className="input-group">
            <input
              type="password"
              placeholder="Password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
          </div>

          <button type="submit" className="auth-submit-btn">
            {isLogin ? (
              <><LogIn size={20} /> Login</>
            ) : (
              <><UserPlus size={20} /> Register</>
            )}
          </button>
        </form>

        <div className="auth-switch">
          <p>
            {isLogin ? "Don't have an account?" : "Already have an account?"}
            <span onClick={() => setIsLogin(!isLogin)}>
              {isLogin ? ' Sign up' : ' Log in'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
