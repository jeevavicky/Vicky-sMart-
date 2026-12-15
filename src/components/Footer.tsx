import React, { useState } from 'react';
import { StoreSettings } from '../types';
import { ShoppingBag, PhoneCall, Mail, MapPin, Clock, ShieldCheck, Heart, Bell, BellRing, Check, Sparkles, Lightbulb } from 'lucide-react';

interface FooterProps {
  settings: StoreSettings;
  onSelectCategory: (categoryName: string) => void;
  onOpenOrders: () => void;
  onOpenRiderPortal?: () => void;
  onOpenSuggestion?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  settings,
  onSelectCategory,
  onOpenOrders,
  onOpenRiderPortal,
  onOpenSuggestion
}) => {
  const [isSubscribed, setIsSubscribed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('push_notifications_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [notificationToast, setNotificationToast] = useState<string | null>(null);

  const handleToggleNotifications = () => {
    const nextState = !isSubscribed;
    setIsSubscribed(nextState);
    try {
      localStorage.setItem('push_notifications_enabled', String(nextState));
    } catch {
      // Ignore storage errors
    }

    if (nextState) {
      setNotificationToast("🔔 Push notifications enabled! You'll receive live order updates & ₹1 flash deal alerts.");
    } else {
      setNotificationToast("🔕 Notifications disabled.");
    }

    setTimeout(() => {
      setNotificationToast(null);
    }, 4000);
  };

  return (
    <footer className="bg-[#EDF6F0] text-slate-700 pt-10 pb-6 border-t border-emerald-200/90">
      <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 text-xs">
        
        {/* Col 1: Store Branding */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {settings.logoUrl ? (
              <img 
                src={settings.logoUrl} 
                alt={settings.storeName || "Store Logo"} 
                className="w-16 h-11 object-contain p-1 rounded-xl bg-white border border-emerald-200/90 shadow-xs shrink-0"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-[#15733A] border border-emerald-700/20 flex items-center justify-center text-white shrink-0">
                <ShoppingBag className="w-5 h-5 text-amber-300" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-1 font-brand-serif font-black text-xl text-emerald-950 tracking-normal">
                <span>{settings.storeName || "Vicky's Mart"}</span>
              </div>
            </div>
          </div>

          <p className="text-slate-600 leading-relaxed text-[11px]">
            {settings.tagline}. Sourced fresh daily with 30-minute local home delivery.
          </p>

          <div className="pt-1 flex items-center gap-2 text-[#15733A] font-bold text-[11px]">
            <ShieldCheck className="w-4 h-4 text-[#15733A]" />
            <span>GSTIN: {settings.gstin}</span>
          </div>
        </div>

        {/* Col 2: Quick Links */}
        <div className="space-y-2">
          <h4 className="font-extrabold text-emerald-950 text-xs uppercase tracking-wider mb-2">Popular Categories</h4>
          <ul className="space-y-1.5 text-slate-600 font-medium">
            <li><button onClick={() => onSelectCategory("Grocery & Staples")} className="hover:text-[#15733A] cursor-pointer">Grocery & Cooking Oils</button></li>
            <li><button onClick={() => onSelectCategory("Fresh Vegetables")} className="hover:text-[#15733A] cursor-pointer">Fresh Vegetables & Fruits</button></li>
            <li><button onClick={() => onSelectCategory("Dairy & Breakfast")} className="hover:text-[#15733A] cursor-pointer">Milk, Paneer & Butter</button></li>
            <li><button onClick={() => onSelectCategory("Snacks & Munchies")} className="hover:text-[#15733A] cursor-pointer">Biscuits, Chips & Chocolates</button></li>
            <li><button onClick={() => onSelectCategory("Household & Cleaning")} className="hover:text-[#15733A] cursor-pointer">Detergents & Cleaners</button></li>
          </ul>
        </div>

        {/* Col 3: Customer Care & Delivery Partners */}
        <div className="space-y-2">
          <h4 className="font-extrabold text-emerald-950 text-xs uppercase tracking-wider mb-2">Customer Care & Fleet</h4>
          <ul className="space-y-1.5 text-slate-600 font-medium">
            {onOpenSuggestion && (
              <li>
                <button
                  onClick={onOpenSuggestion}
                  className="text-amber-700 hover:text-amber-800 font-extrabold cursor-pointer flex items-center gap-1.5"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                  <span>Request Product or Suggest Feature</span>
                </button>
              </li>
            )}
            <li><button onClick={onOpenOrders} className="hover:text-[#15733A] cursor-pointer">Track Order Status</button></li>
            {onOpenRiderPortal && (
              <li>
                <button 
                  onClick={onOpenRiderPortal} 
                  className="text-[#15733A] hover:text-emerald-800 font-extrabold cursor-pointer flex items-center gap-1"
                >
                  <span>🛵 Delivery Partner / Rider Portal</span>
                </button>
              </li>
            )}
            <li><span className="hover:text-[#15733A] cursor-pointer">Free Delivery Terms (Above ₹{settings.freeDeliveryThreshold})</span></li>
            <li><span className="hover:text-[#15733A] cursor-pointer">Return & Refund Policy</span></li>
            <li><span className="hover:text-[#15733A] cursor-pointer">Privacy & Terms</span></li>
          </ul>
        </div>

        {/* Col 4: Store Location, Contact & Push Notification Subscription */}
        <div className="space-y-2.5">
          <h4 className="font-extrabold text-emerald-950 text-xs uppercase tracking-wider mb-2">Visit Store & Alerts</h4>
          
          <div className="flex items-start gap-2 text-slate-700">
            <MapPin className="w-4 h-4 text-[#15733A] shrink-0 mt-0.5" />
            <span>{settings.address}, {settings.city} - {settings.pincode}</span>
          </div>

          <div className="flex items-center gap-2 text-slate-700">
            <PhoneCall className="w-4 h-4 text-[#15733A] shrink-0" />
            <span>{settings.phone}</span>
          </div>

          <div className="flex items-center gap-2 text-slate-700">
            <Mail className="w-4 h-4 text-[#15733A] shrink-0" />
            <span>{settings.email}</span>
          </div>

          <div className="flex items-center gap-2 text-emerald-950 text-[11px] bg-white p-2 rounded-lg border border-emerald-200/80 shadow-2xs">
            <Clock className="w-4 h-4 text-[#15733A] shrink-0" />
            <span>Hours: {settings.storeOpeningHours}</span>
          </div>

          {/* Push Notification Toggle Box */}
          <div className="pt-2">
            <div className={`p-3 rounded-xl border transition-all ${
              isSubscribed 
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950' 
                : 'bg-white border-emerald-200/80 text-slate-700'
            }`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {isSubscribed ? (
                    <BellRing className="w-4 h-4 text-emerald-600 shrink-0 animate-bounce" />
                  ) : (
                    <Bell className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <div className="truncate">
                    <p className="font-extrabold text-xs text-slate-900 leading-tight flex items-center gap-1">
                      <span>Order & Deal Alerts</span>
                      {isSubscribed && <Sparkles className="w-3 h-3 text-amber-500" />}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {isSubscribed ? "Push notifications active" : "Get ₹1 deal & order updates"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleNotifications}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                    isSubscribed ? 'bg-[#15733A]' : 'bg-slate-300'
                  }`}
                  role="switch"
                  aria-checked={isSubscribed}
                  title="Toggle Push Notifications"
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      isSubscribed ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {notificationToast && (
                <div className="mt-2 text-[11px] font-bold text-emerald-900 bg-amber-50 border border-amber-200 p-1.5 rounded-lg text-center animate-in fade-in slide-in-from-top-1">
                  {notificationToast}
                </div>
              )}
            </div>
          </div>

        </div>

      </div>

      <div className="max-w-7xl mx-auto px-4 pt-6 border-t border-emerald-200 text-center text-slate-600 text-[11px] flex flex-col sm:flex-row items-center justify-between gap-3">
        <p>© {new Date().getFullYear()} <span className="font-brand-serif font-extrabold text-emerald-950">{settings.storeName}</span>. Wishing you a joyful New Year 2027.</p>
        <div className="flex items-center gap-1.5 font-bold text-slate-700">
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-extrabold">POWERED BY</span>
          <span className="text-[#15733A] font-black tracking-wider bg-white px-2 py-0.5 rounded-md border border-emerald-200">VICKY</span>
        </div>
        <p className="flex items-center justify-center gap-1 text-slate-600">
          Made with <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" /> for local grocery shoppers
        </p>
      </div>
    </footer>
  );
};

