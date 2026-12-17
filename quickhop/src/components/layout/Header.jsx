// src/components/layout/Header.jsx
import { Package, Phone, ShoppingCart, User } from "lucide-react";
import SearchBar from "../common/SeacrchBar";
import MenuBar from '../ui/MenuBar';
import logo from '../clubpro_logo.webp';
import { Link, useNavigate } from "react-router-dom";
import TopBar from "./TopBar";

export default function Header() {
  const navigate = useNavigate();
  const handleHomeClick = (e) => {
    e.preventDefault();
    navigate("/");
    window.history.replaceState(null, "", "/quick-shop/");
  };

  return (
    <>
      <header className=" hidden md:block bg-white shadow-sm sticky top-0 z-50">
        <TopBar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-3.5 gap-6">
            {/* Logo */}
            <div className="flex items-center shrink-0">
              <a href="/quick-shop/" onClick={handleHomeClick} className="h-[56px] flex flex-col justify-between items-center">
                <img
                  src={logo}
                  className="h-[43px] w-auto object-contain"
                  alt="Club Pro Manufacturing USA"
                />
                <span className="text-[11px] font-medium leading-none text-gray-700 text-center">
                  Green Grass and Quick Shop
                </span>
              </a>
            </div>

            {/* Search - visible on medium+ */}
            <div className="hidden md:flex items-center flex-1 max-w-2xl mx-4 h-[56px]">
              <SearchBar />
            </div>

            {/* Right side */}
            <div className="hidden lg:flex items-center gap-6 h-[56px]">
              <div className="flex items-center gap-2">
                <Phone size={20} className="text-[#f9c821]" />
                <div className="text-sm">
                  <div>Call us now: <strong>+1 800 467 2844</strong></div>
                  <div className="text-xs text-gray-500">info@clubpro.com</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <MenuBar />
      </header>
    </>
  );
}
