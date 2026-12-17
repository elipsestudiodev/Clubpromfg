import { useEffect } from "react";
import { Routes, Route, Outlet, Navigate, useLocation } from "react-router-dom";
import { CartProvider } from "./context/CartContext";

import TopBar from "./components/TopBar";
import Header from "./components/Header";
import Navigation from "./components/Navigation";
import Footer from "./components/Footer";

import Home from "./pages/Home";
import ClubCar from "./pages/ClubCar";
import EzGo from "./pages/EzGo";
import Yamaha from "./pages/Yamaha";
import ClubPro from "./pages/ClubPro";
import Checkout from "./pages/Checkout";
import DealerRegistration from "./components/DealerRegistration";
import GolfCartBuilder from "./pages/GolfCartBuilder";
import LoginPage from "./pages/Login";

import ProtectedRoute from "./routes/ProtectedRoute";
import Profile from "./pages/Profile";
import Contact from "./pages/Contact";
import OurPolicies from "./pages/OurPolicies";
import ForgotPassword from "./pages/ForgotPassword";

export default function App() {
  const location = useLocation();

  // Always keep trailing slash on root URL: /greengrass -> /greengrass/
  useEffect(() => {
    if (window.location.pathname === "/greengrass") {
      window.history.replaceState(
        null,
        "",
        `/greengrass/${window.location.search}${window.location.hash}`
      );
    }
  }, [location]);

  return (
    <CartProvider>
      <div className="app-container">

        <Routes>
          {/* 🔓 Public route */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dealer-registration" element={<DealerRegistration />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />


          {/* 🔐 Everything else is protected */}
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <>
                  <TopBar />
                  <Header />
                  <Navigation />
                  <Outlet />
                  <Footer />
                </>
              }
            >
              <Route path="/" element={<Home />} />
              <Route path="/clubcar" element={<Navigate to="/brand/clubcar" replace />} />
              <Route path="/ezgo" element={<Navigate to="/brand/e-z-go" replace />} />
              <Route path="/yamaha" element={<Navigate to="/brand/yamaha" replace />} />
              <Route path="/clubpro" element={<ClubPro />} />
              <Route path="/brand/:brandSlug" element={<GolfCartBuilder />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/our-policies" element={<OurPolicies />} />
            </Route>
          </Route>
        </Routes>

      </div>
    </CartProvider>
  );
}
