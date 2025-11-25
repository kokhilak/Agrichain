import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import FarmerDashboard from './pages/farmer/Dashboard';
import TransporterDashboard from './pages/transporter/Dashboard';
import RetailerDashboard from './pages/retailer/Dashboard';
import AdminDashboard from './pages/admin/Dashboard';
import Feedback from './pages/Feedback';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/farmer" element={<FarmerDashboard />} />
          <Route path="/transporter" element={<TransporterDashboard />} />
          <Route path="/retailer" element={<RetailerDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
