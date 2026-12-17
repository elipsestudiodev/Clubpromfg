import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Clock,
  Mail,
  Phone,
  X,
  CheckCircle2,
} from 'lucide-react';

export interface ContactDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialBrand?: string;
}

export const ContactDrawer: React.FC<ContactDrawerProps> = ({
  isOpen,
  onClose,
  initialBrand,
}) => {
  const [contactReason, setContactReason] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [yearModel, setYearModel] = useState('');
  const [golfCartBrand, setGolfCartBrand] = useState(initialBrand || '');
  const [powerType, setPowerType] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync initial brand if provided
  useEffect(() => {
    if (initialBrand) {
      setGolfCartBrand(initialBrand);
    }
  }, [initialBrand]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background scrolling when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Simulate API inquiry submission
    setTimeout(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
    }, 600);
  };

  const handleReset = () => {
    setIsSubmitted(false);
    setContactReason('');
    setFirstName('');
    setLastName('');
    setAddress('');
    setEmail('');
    setPhone('');
    setYearModel('');
    setGolfCartBrand(initialBrand || '');
    setPowerType('');
    setMessage('');
  };

  return (
    <>
      {/* Dimmed Backdrop */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-[2px] z-50 transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-In Side Drawer */}
      <aside
        className={`fixed top-0 right-0 h-full w-full max-w-[420px] sm:max-w-[450px] bg-white text-[#111418] z-50 flex flex-col border-l border-[#e5e7eb] transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isOpen
            ? 'translate-x-0 shadow-[-10px_0_30px_rgba(0,0,0,0.15)]'
            : 'translate-x-full shadow-none pointer-events-none'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Contact Us"
      >
        {/* Header: Back arrow in Green + "Contact Us" + Close X button */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e5e7eb] shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="p-1 -ml-1 text-[#111418] hover:text-[#EAB800] transition-transform duration-150 hover:-translate-x-0.5 cursor-pointer"
              aria-label="Back / Close Contact"
              id="btn-close-contact-drawer-back"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
            </button>
            <h2 className="text-lg font-medium tracking-tight text-[#111418] m-0 font-['Poppins',sans-serif]">
              Contact Us
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6b7280] hover:text-[#111418] transition-colors cursor-pointer"
            aria-label="Close Contact"
            id="btn-close-contact-drawer-x"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Drawer Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-5 space-y-6">
          {isSubmitted ? (
            /* Submission Confirmation Screen */
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#FFF9DB] border border-[#FFD000] flex items-center justify-center text-[#111418]">
                <CheckCircle2 className="w-8 h-8 stroke-[2]" />
              </div>
              <h3 className="text-xl font-medium text-[#111418] tracking-tight font-['Poppins',sans-serif]">
                Inquiry Received!
              </h3>
              <p className="text-xs text-[#4b525d] max-w-[280px] leading-relaxed">
                Thank you for contacting us. A golf cart specialist from our team will review
                your details and reach out shortly.
              </p>
              <div className="pt-4 flex flex-col gap-2.5 w-full max-w-[240px]">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-[6px] bg-[#FFD000] hover:bg-[#F2C400] text-[#111418] font-semibold py-2.5 px-4 font-medium text-xs tracking-wide transition-all duration-150 active:scale-95 cursor-pointer font-['Poppins',sans-serif]"
                >
                  Back to Customizer
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full text-xs text-[#6b7280] hover:text-[#111418] py-1.5 transition-colors cursor-pointer"
                >
                  Send another inquiry
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Top Contact Info Section */}
              <div>
                <span className="text-[10px] text-[#6b7280] font-medium uppercase tracking-wider block font-['Poppins',sans-serif]">
                  Need Help With Your Build?
                </span>
                <h3 className="text-base sm:text-lg font-medium text-[#111418] tracking-tight mt-0.5 font-['Poppins',sans-serif]">
                  Talk to our team.
                </h3>

                {/* Quick Contact Cards */}
                <div className="grid grid-cols-2 gap-2.5 mt-3">
                  {/* Call / Text Card */}
                  <a
                    href="tel:5718822787"
                    className="rounded-[8px] border border-[#d1d5db] hover:border-[#FFD000] bg-[#f9fafb] hover:bg-[#FFF9DB]/70 p-3 flex flex-col justify-between h-full transition-colors cursor-pointer group select-none block"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-6 h-6 rounded-[4px] bg-[#FFF9DB] flex items-center justify-center">
                        <Phone className="w-3.5 h-3.5 text-[#111418]" />
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#111418] opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <div className="mt-2.5">
                      <span className="text-xs font-medium text-[#111418] block font-['Poppins',sans-serif]">
                        Call / Text
                      </span>
                      <span className="text-[11px] text-[#4b525d] block mt-0.5 leading-tight">
                        571-88-CARTS
                      </span>
                      <span className="text-[10px] text-[#6b7280] block leading-tight">
                        (571-882-2787)
                      </span>
                    </div>
                  </a>

                  {/* Email Us Card */}
                  <a
                    href="mailto:support@clubpro.com"
                    className="rounded-[8px] border border-[#d1d5db] hover:border-[#FFD000] bg-[#f9fafb] hover:bg-[#FFF9DB]/70 p-3 flex flex-col justify-between h-full transition-colors cursor-pointer group select-none block"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-6 h-6 rounded-[4px] bg-[#FFF9DB] flex items-center justify-center">
                        <Mail className="w-3.5 h-3.5 text-[#111418]" />
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#111418] opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <div className="mt-2.5">
                      <span className="text-xs font-medium text-[#111418] block font-['Poppins',sans-serif]">
                        Email Us
                      </span>
                      <span className="text-[11px] text-[#4b525d] block mt-0.5 leading-tight truncate">
                        support@clubpro.com
                      </span>
                    </div>
                  </a>
                </div>
              </div>

              {/* Thin Divider */}
              <div className="h-px bg-[#e5e7eb] w-full" />

              {/* Inquiry Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <h4 className="text-base font-medium text-[#111418] tracking-tight font-['Poppins',sans-serif]">
                    Send an Inquiry
                  </h4>
                  <p className="text-xs text-[#6b7280] mt-0.5 leading-relaxed">
                    Fill out the form below and our team will get back to you.
                  </p>
                </div>

                {/* Contact Reason */}
                <div>
                  <label
                    htmlFor="contact-reason"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Contact Reason
                  </label>
                  <div className="relative rounded-[6px] border border-[#d1d5db] focus-within:border-[#FFD000] bg-[#f9fafb] flex items-center transition-colors">
                    <select
                      id="contact-reason"
                      value={contactReason}
                      onChange={(e) => setContactReason(e.target.value)}
                      required
                      className="w-full bg-transparent px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none appearance-none cursor-pointer pr-8 font-['Poppins',sans-serif]"
                    >
                      <option value="" disabled className="bg-white text-[#6b7280]">
                        Select inquiry type
                      </option>
                      <option value="General Inquiry" className="bg-white text-[#111418]">
                        General Inquiry
                      </option>
                      <option value="Custom Build Help" className="bg-white text-[#111418]">
                        Custom Build Help
                      </option>
                      <option value="Enclosure Inquiry" className="bg-white text-[#111418]">
                        Enclosure Questions &amp; Fitment
                      </option>
                      <option value="Pricing & Quotes" className="bg-white text-[#111418]">
                        Pricing &amp; Custom Quotes
                      </option>
                      <option value="Parts & Upgrades" className="bg-white text-[#111418]">
                        Parts, Seats &amp; Wheels
                      </option>
                      <option value="Shipping & Delivery" className="bg-white text-[#111418]">
                        Shipping &amp; Delivery
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#111418] absolute right-2.5 pointer-events-none" />
                  </div>
                </div>

                {/* First Name & Last Name (2 Cols) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="first-name"
                      className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                    >
                      First Name
                    </label>
                    <input
                      type="text"
                      id="first-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                      required
                      className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="last-name"
                      className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                    >
                      Last Name
                    </label>
                    <input
                      type="text"
                      id="last-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Last name"
                      required
                      className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* Address */}
                <div>
                  <label
                    htmlFor="contact-address"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Address
                  </label>
                  <input
                    type="text"
                    id="contact-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Address"
                    className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none transition-colors"
                  />
                </div>

                {/* Email Address */}
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Email Address
                  </label>
                  <input
                    type="email"
                    id="contact-email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none transition-colors"
                  />
                </div>

                {/* Phone Number */}
                <div>
                  <label
                    htmlFor="contact-phone"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    id="contact-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone number"
                    className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none transition-colors"
                  />
                </div>

                {/* Golf Cart Year and Model */}
                <div>
                  <label
                    htmlFor="cart-year-model"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Golf Cart Year and Model
                  </label>
                  <input
                    type="text"
                    id="cart-year-model"
                    value={yearModel}
                    onChange={(e) => setYearModel(e.target.value)}
                    placeholder="Year, model and brand"
                    className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none transition-colors"
                  />
                </div>

                {/* Golf Cart Brand */}
                <div>
                  <label
                    htmlFor="cart-brand-select"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Golf Cart Brand
                  </label>
                  <div className="relative rounded-[6px] border border-[#d1d5db] focus-within:border-[#FFD000] bg-[#f9fafb] flex items-center transition-colors">
                    <select
                      id="cart-brand-select"
                      value={golfCartBrand}
                      onChange={(e) => setGolfCartBrand(e.target.value)}
                      className="w-full bg-transparent px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none appearance-none cursor-pointer pr-8 font-['Poppins',sans-serif]"
                    >
                      <option value="" disabled className="bg-white text-[#6b7280]">
                        Select brand
                      </option>
                      <option value="Club Car" className="bg-white text-[#111418]">
                        Club Car
                      </option>
                      <option value="Yamaha" className="bg-white text-[#111418]">
                        Yamaha
                      </option>
                      <option value="EZGO" className="bg-white text-[#111418]">
                        EZGO
                      </option>
                      <option value="Carryall" className="bg-white text-[#111418]">
                        Carryall
                      </option>
                      <option value="Umax" className="bg-white text-[#111418]">
                        Umax
                      </option>
                      <option value="Other" className="bg-white text-[#111418]">
                        Other
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#111418] absolute right-2.5 pointer-events-none" />
                  </div>
                </div>

                {/* Gas? Or 36V, 48V, 72V Electric? */}
                <div>
                  <label
                    htmlFor="cart-power-type"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Gas? Or 36V, 48V, 72V Electric?
                  </label>
                  <div className="relative rounded-[6px] border border-[#d1d5db] focus-within:border-[#FFD000] bg-[#f9fafb] flex items-center transition-colors">
                    <select
                      id="cart-power-type"
                      value={powerType}
                      onChange={(e) => setPowerType(e.target.value)}
                      className="w-full bg-transparent px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none appearance-none cursor-pointer pr-8 font-['Poppins',sans-serif]"
                    >
                      <option value="" disabled className="bg-white text-[#6b7280]">
                        Select power type
                      </option>
                      <option value="Gas" className="bg-white text-[#111418]">
                        Gas
                      </option>
                      <option value="36V Electric" className="bg-white text-[#111418]">
                        36V Electric
                      </option>
                      <option value="48V Electric" className="bg-white text-[#111418]">
                        48V Electric
                      </option>
                      <option value="72V Electric" className="bg-white text-[#111418]">
                        72V Electric
                      </option>
                      <option value="Lithium" className="bg-white text-[#111418]">
                        Lithium Electric
                      </option>
                      <option value="Not Sure" className="bg-white text-[#111418]">
                        Not Sure / Need Advice
                      </option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#111418] absolute right-2.5 pointer-events-none" />
                  </div>
                </div>

                {/* Tell Us More? */}
                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-[10px] uppercase tracking-wider text-[#4b525d] mb-1.5 font-['Poppins',sans-serif]"
                  >
                    Tell Us More?
                  </label>
                  <textarea
                    id="contact-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Message"
                    className="w-full rounded-[6px] border border-[#d1d5db] focus:border-[#FFD000] bg-[#f9fafb] px-3 py-2.5 text-xs text-[#111418] placeholder-[#9ca3af] focus:outline-none resize-none leading-relaxed transition-colors"
                  />
                </div>

                {/* Send Inquiry Button */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-[6px] bg-[#FFD000] hover:bg-[#F2C400] active:bg-[#E0B400] disabled:opacity-60 text-[#111418] font-semibold py-3 sm:py-3.5 px-4 font-medium text-sm tracking-wide flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.99] cursor-pointer shadow-lg font-['Poppins',sans-serif] mt-5"
                >
                  <span>{isSubmitting ? 'Sending...' : 'Send Inquiry'}</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </button>

                {/* Working Hours Footer */}
                <div className="flex items-center justify-center gap-2 text-[11px] text-[#6b7280] font-normal pt-2 select-none">
                  <Clock className="w-3.5 h-3.5 text-[#6b7280] shrink-0" />
                  <span className="truncate">
                    Mon – Fri 9 AM – 5 PM EST • Sat 9 AM – 1 PM EST
                  </span>
                </div>
              </form>
            </>
          )}
        </div>
      </aside>
    </>
  );
};

export default ContactDrawer;
