import { useState, useEffect } from 'react';

const API_URL = 'http://localhost:5000/api';

function App() {
  const [view, setView] = useState('login'); // login, register, dashboard
  const [user, setUser] = useState(null);
  
  // Forms
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  
  const [alert, setAlert] = useState(null);

  // Dashboard Data
  const [history, setHistory] = useState([]);

  useEffect(() => {
    if (view === 'dashboard') {
      fetchDashboard();
    }
  }, [view]);

  const showAlert = (msg, type = 'error') => {
    setAlert({ msg, type });
    setTimeout(() => setAlert(null), 5000);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      showAlert('Registered successfully! You can now log in.', 'success');
      setView('login');
      setPassword('');
    } catch (err) {
      showAlert(err.message);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      // Simulate device and IP for realism
      const device = navigator.userAgent;
      const ip_address = "192.168.1." + Math.floor(Math.random() * 255);

      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, device, ip_address })
      });
      const data = await res.json();
      
      if (!res.ok) {
        if (data.flagged) {
          showAlert('Account locked due to suspicious activity.', 'danger');
        } else {
          showAlert(data.error || 'Login failed');
        }
        return;
      }
      
      setUser({ username });
      if (data.alert) {
        showAlert(data.alert, 'warning');
      } else {
        showAlert('Logged in successfully!', 'success');
      }
      setView('dashboard');
      setPassword('');
    } catch (err) {
      showAlert('Network error connecting to backend.');
    }
  };

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${API_URL}/dashboard`);
      const data = await res.json();
      setHistory(data);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen p-8 flex flex-col items-center">
      <header className="mb-12 text-center">
        <h1 className="text-4xl font-bold text-cyber-neon mb-2">Smart Login Monitor</h1>
        <p className="text-gray-400">Cybersecurity Activity Tracker</p>
      </header>

      {alert && (
        <div className={`mb-6 p-4 rounded border w-full max-w-md text-center ${
          alert.type === 'success' ? 'bg-cyber-success/20 border-cyber-success text-cyber-success' :
          alert.type === 'warning' ? 'bg-orange-500/20 border-orange-500 text-orange-500' :
          'bg-cyber-danger/20 border-cyber-danger text-cyber-danger'
        }`}>
          {alert.msg}
        </div>
      )}

      {view !== 'dashboard' && (
        <div className="bg-cyber-surface p-8 rounded-xl border border-gray-800 w-full max-w-md shadow-2xl">
          <h2 className="text-2xl font-semibold mb-6 text-white text-center">
            {view === 'login' ? 'Secure Login' : 'Create Account'}
          </h2>
          <form onSubmit={view === 'login' ? handleLogin : handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Username</label>
              <input 
                type="text" 
                className="w-full bg-cyber-dark border border-gray-700 rounded px-4 py-2 text-white focus:outline-none focus:border-cyber-accent"
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Password</label>
              <input 
                type="password" 
                className="w-full bg-cyber-dark border border-gray-700 rounded px-4 py-2 text-white focus:outline-none focus:border-cyber-accent"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="w-full bg-cyber-accent hover:bg-blue-600 text-white font-medium py-2 rounded transition-colors mt-4">
              {view === 'login' ? 'Authenticate' : 'Register'}
            </button>
          </form>
          
          <div className="mt-6 text-center text-sm text-gray-500">
            {view === 'login' ? (
              <p>No account? <button onClick={() => setView('register')} className="text-cyber-neon hover:underline">Register here</button></p>
            ) : (
              <p>Already registered? <button onClick={() => setView('login')} className="text-cyber-neon hover:underline">Login here</button></p>
            )}
          </div>
        </div>
      )}

      {view === 'dashboard' && (
        <div className="w-full max-w-5xl">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-semibold text-white">Security Dashboard</h2>
            <button onClick={() => { setUser(null); setView('login'); }} className="text-gray-400 hover:text-white px-4 py-2 border border-gray-700 rounded hover:bg-gray-800">
              Logout
            </button>
          </div>

          <div className="bg-cyber-surface border border-gray-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-400">
                <thead className="bg-gray-900/50 text-gray-300 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-4 font-medium">Time</th>
                    <th className="px-6 py-4 font-medium">User</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                    <th className="px-6 py-4 font-medium">IP Address</th>
                    <th className="px-6 py-4 font-medium">Anomaly</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {history.length === 0 ? (
                    <tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">No login history found.</td></tr>
                  ) : (
                    history.map(attempt => (
                      <tr key={attempt.id} className={`hover:bg-gray-800/30 transition-colors ${attempt.is_anomalous ? 'bg-cyber-danger/5 border-l-4 border-cyber-danger' : ''}`}>
                        <td className="px-6 py-4 whitespace-nowrap">{new Date(attempt.timestamp).toLocaleString()}</td>
                        <td className="px-6 py-4 font-medium text-gray-300">{attempt.username}</td>
                        <td className="px-6 py-4">
                          {attempt.success ? 
                            <span className="px-2 py-1 rounded-full bg-cyber-success/20 text-cyber-success text-xs font-medium">Success</span> : 
                            <span className="px-2 py-1 rounded-full bg-gray-700/50 text-gray-300 text-xs font-medium">Failed</span>
                          }
                        </td>
                        <td className="px-6 py-4 font-mono text-xs text-gray-500">{attempt.ip_address || 'Unknown'}</td>
                        <td className="px-6 py-4">
                          {attempt.is_anomalous ? 
                            <span className="text-cyber-danger text-xs font-semibold flex items-center gap-1">
                              <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                              {attempt.anomaly_reason}
                            </span> : 
                            <span className="text-gray-600 text-xs">-</span>
                          }
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
