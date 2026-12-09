// src/components/layout/Header.jsx
import { Package, Phone, ShoppingCart, User } from "lucide-react";
import SearchBar from "../common/SeacrchBar";
import MenuBar from '../ui/MenuBar';
import logo from '../clubpro_logo.webp';
import { Link } from "react-router-dom";
import TopBar from "./TopBar";

export default function Header() {
  return (
    <>
      <header className=" hidden md:block bg-white shadow-sm sticky top-0 z-50">
        <TopBar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-start justify-between py-3.5 md:py-4 gap-6">
            {/* Logo */}
            <div className="flex items-start shrink-0">
              <Link to={"/"} className="flex flex-col items-center">
                <img
                  src={logo}
                  className="h-14 md:h-[60px] w-auto object-contain -mt-0.5"
                  alt="Club Pro Manufacturing USA"
                />
                <span className="text-xs md:text-[13px] font-medium mt-1 leading-none text-gray-700 text-center">
                  Green Grass and Quick Shop
                </span>
              </Link>
            </div>

            {/* Search - visible on medium+ */}
            <div className="hidden md:block flex-1 max-w-2xl mx-4">
              <SearchBar />
            </div>

            {/* Right side */}
            <div className="hidden lg:flex items-center gap-6 self-center">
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
