import React, { useState } from 'react';
import Navbar from './components/Navbar';
import TesterView from './components/TesterView';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';
import SupabaseSetupGuide from './components/SupabaseSetupGuide';

export default function App() {
  const [currentRole, setCurrentRole] = useState('tester'); // 'tester' | 'admin'
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [adminUser, setAdminUser] = useState(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  const handleAdminLoginSuccess = (user) => {
    setAdminUser(user);
    setIsAdminLoggedIn(true);
  };

  return (
    <div className="app-container">
      <Navbar
        currentRole={currentRole}
        setCurrentRole={setCurrentRole}
        isAdminLoggedIn={isAdminLoggedIn}
        setIsAdminLoggedIn={setIsAdminLoggedIn}
        onOpenConfigModal={() => setIsConfigModalOpen(true)}
      />

      {currentRole === 'tester' && <TesterView />}

      {currentRole === 'admin' && (
        !isAdminLoggedIn ? (
          <AdminLogin onLoginSuccess={handleAdminLoginSuccess} />
        ) : (
          <AdminDashboard />
        )
      )}

      <SupabaseSetupGuide
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
      />
    </div>
  );
}
