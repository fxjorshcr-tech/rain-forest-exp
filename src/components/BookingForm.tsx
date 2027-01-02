"use client";

import { useEffect, useMemo, useState } from "react";
import { Shield, Clock, Users, Check, CalendarDays, ChevronLeft, ChevronRight, CreditCard, User, Mail, Phone, Globe, MapPin } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { es as esLocale } from "date-fns/locale/es";
import type { Tour } from "@/data/tours";
import { useLanguage } from "@/i18n/context";
import {
  MIN_BOOKING_LEAD_HOURS,
  costaRicaDate,
  isDepartureBookable,
  toIsoDate,
} from "@/lib/bookingTime";

const COUNTRIES = [
  "United States", "Canada", "Costa Rica", "Mexico", "Guatemala", "Panama",
  "Colombia", "Brazil", "Argentina", "Chile", "Peru", "Ecuador",
  "United Kingdom", "Germany", "France", "Spain", "Italy", "Netherlands",
  "Switzerland", "Australia", "New Zealand", "Japan", "South Korea",
  "China", "India", "Israel", "South Africa", "Other",
];

export default function BookingForm({ tour }: { tour: Tour }) {
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  // Resolved in the browser only: the page HTML is cached and rendered in UTC,
  // so a date computed on the server can be stale and leave valid days disabled.
  // Refreshed every minute so departures close while the page stays open.
  const [now, setNow] = useState<Date | null>(null);
  const [month, setMonth] = useState<Date | undefined>();
  const startTimes = tour.startTimes ?? [];
  const [time, setTime] = useState(startTimes[0] ?? "");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [phone, setPhone] = useState("");
  const [pickup, setPickup] = useState("");
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const { t, locale } = useLanguage();

  const total = adults * tour.price + children * Math.round(tour.price * 0.5);

  const formattedDate = selectedDate
    ? selectedDate.toLocaleDateString(locale === "es" ? "es-CR" : "en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

  const isoDate = selectedDate ? toIsoDate(selectedDate) : "";

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Tours run in Costa Rica, so the first bookable day is today's date there,
  // whatever timezone the visitor's device is in.
  const todayIso = now ? costaRicaDate(now) : null;
  const today = useMemo(() => {
    if (!todayIso) return null;
    const [year, monthNumber, day] = todayIso.split("-").map(Number);
    return new Date(year, monthNumber - 1, day);
  }, [todayIso]);

  // Departures on a given day that are still far enough ahead to book online.
  const openTimes = (date: Date) =>
    startTimes.filter((st) =>
      isDepartureBookable(toIsoDate(date), st, now ?? new Date())
    );
  const isDayOpen = (date: Date) =>
    startTimes.length === 0 || openTimes(date).length > 0;
  const isTimeOpen = (st: string) =>
    !selectedDate || openTimes(selectedDate).includes(st);

  const canContinue =
    !!selectedDate && (startTimes.length === 0 || isTimeOpen(time));
  // Same-day visitors are the ones who run into a closed departure.
  const showLastMinuteNote = !!today && openTimes(today).length < startTimes.length;

  const handlePayment = async () => {
    setIsProcessing(true);
    setPaymentError("");

    try {
      const res = await fetch("/api/booking/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourSlug: tour.slug,
          tourTitle: tour.title,
          date: isoDate,
          formattedDate,
          time,
          adults,
          children,
          total,
          firstName,
          lastName,
          email,
          country,
          phone,
          pickupLocation: pickup.trim(),
          locale,
          pricePerAdult: tour.price,
          pricePerChild: Math.round(tour.price * 0.5),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.error) {
        setPaymentError(
          data.code === "departure_closed"
            ? t.booking.departureClosed
            : data.error || t.booking.paymentError
        );
        setIsProcessing(false);
        return;
      }

      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }

      // Successful response but no redirect URL — surface an error instead of
      // leaving the button spinning indefinitely.
      setPaymentError(t.booking.paymentError);
      setIsProcessing(false);
    } catch {
      setPaymentError(t.booking.paymentError);
      setIsProcessing(false);
    }
  };

  const trustSignals = [t.booking.freeCancellation, t.booking.instantConfirmation, t.booking.secureBooking];

  const isStep2Valid = firstName.trim() && lastName.trim() && email.trim() && country && phone.trim() && pickup.trim();

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto">
      {/* Header */}
      <div className="bg-forest-900 text-white p-6">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold">${tour.price}</span>
          <span className="text-white/70 text-sm">{t.booking.perPerson}</span>
        </div>
        <div className="mt-2 flex items-center gap-4 text-sm text-white/70">
          <span className="flex items-center gap-1">
            <Clock size={14} />
            {tour.duration}
          </span>
          <span className="flex items-center gap-1">
            <Users size={14} />
            {tour.maxGroup}
          </span>
        </div>
        {/* Step indicator */}
        <div className="mt-4 flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  step >= s
                    ? "bg-white text-forest-900"
                    : "bg-white/20 text-white/50"
                }`}
              >
                {step > s ? <Check size={14} /> : s}
              </div>
              {s < 3 && (
                <div
                  className={`w-8 h-0.5 transition-all ${
                    step > s ? "bg-white" : "bg-white/20"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-5">
        {step === 1 ? (
          <>
            {/* Calendar */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-3">
                <CalendarDays size={16} className="text-forest-600" />
                {t.booking.selectDate}
              </label>
              <div className="flex justify-center min-h-[252px]">
                {today && (
                <DayPicker
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    if (!date) return;
                    // Picking a day that belongs to the next month jumps there.
                    setMonth(date);
                    // Keep the chosen departure valid for the new day.
                    const open = openTimes(date);
                    if (open.length > 0 && !open.includes(time)) setTime(open[0]);
                  }}
                  month={month ?? today}
                  onMonthChange={setMonth}
                  startMonth={today}
                  today={today}
                  disabled={[{ before: today }, (date) => !isDayOpen(date)]}
                  showOutsideDays
                  locale={locale === "es" ? esLocale : undefined}
                  classNames={{
                    root: "w-full",
                    // `relative` anchors the month arrows to the calendar itself;
                    // without it they attach to the sticky card and end up on its header.
                    months: "w-full relative",
                    month: "w-full",
                    month_caption: "flex justify-center items-center h-9 mb-2",
                    caption_label: "text-sm font-semibold text-gray-900 capitalize",
                    nav: "flex items-center justify-between absolute inset-x-0 top-0 h-9",
                    button_previous:
                      "w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-700 transition-colors cursor-pointer hover:bg-forest-50 hover:text-forest-700 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent aria-disabled:hover:text-gray-700",
                    button_next:
                      "w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 text-gray-700 transition-colors cursor-pointer hover:bg-forest-50 hover:text-forest-700 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent aria-disabled:hover:text-gray-700",
                    weekdays: "grid grid-cols-7 mb-1",
                    weekday: "text-xs font-medium text-gray-400 text-center py-1",
                    weeks: "w-full",
                    week: "grid grid-cols-7",
                    day: "text-center p-0",
                    day_button:
                      "w-9 h-9 mx-auto text-sm rounded-lg transition-all font-medium enabled:cursor-pointer enabled:hover:bg-forest-50 enabled:hover:text-forest-700 disabled:cursor-not-allowed",
                    // Styled on the button so its hover colors can't hide the
                    // number of the selected day.
                    selected:
                      "[&>button]:!bg-forest-700 [&>button]:!text-white [&>button]:hover:!bg-forest-800",
                    today: "font-bold text-forest-700",
                    outside: "text-gray-500",
                    disabled: "!text-gray-200",
                    month_grid: "w-full relative",
                  }}
                  components={{
                    Chevron: ({ orientation }) =>
                      orientation === "left" ? (
                        <ChevronLeft size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      ),
                  }}
                />
                )}
              </div>
              {selectedDate && (
                <div className="mt-2 text-center">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-forest-700 bg-forest-50 px-3 py-1 rounded-full">
                    <CalendarDays size={14} />
                    {formattedDate}
                  </span>
                </div>
              )}
            </div>

            {/* Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {t.booking.startTime}
              </label>
              <div className="flex flex-wrap gap-2">
                {startTimes.map((st) => {
                  const open = isTimeOpen(st);
                  return (
                    <button
                      key={st}
                      onClick={() => setTime(st)}
                      disabled={!open}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                        !open
                          ? "bg-gray-50 text-gray-300 line-through cursor-not-allowed"
                          : time === st
                            ? "bg-forest-700 text-white shadow-md shadow-forest-700/20 cursor-pointer"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer"
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
              {showLastMinuteNote && (
                <p className="mt-2 text-xs text-gray-500 leading-relaxed">
                  {t.booking.lastMinuteNote.replace(
                    "{hours}",
                    String(MIN_BOOKING_LEAD_HOURS)
                  )}{" "}
                  <a
                    href={`https://wa.me/50685104507?text=${encodeURIComponent(
                      `${t.booking.whatsappMsg} ${tour.title}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-forest-700 hover:text-forest-800 underline"
                  >
                    {t.booking.lastMinuteCta}
                  </a>
                </p>
              )}
            </div>

            {/* Adults */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {t.booking.adults}
              </label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setAdults(Math.max(tour.minPeople, adults - 1))}
                  className="w-10 h-10 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-colors cursor-pointer"
                >
                  -
                </button>
                <span className="w-8 text-center font-semibold text-gray-900">
                  {adults}
                </span>
                <button
                  onClick={() => setAdults(adults + 1)}
                  className="w-10 h-10 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-colors cursor-pointer"
                >
                  +
                </button>
                <span className="text-sm text-gray-500 ml-2">
                  × ${tour.price}
                </span>
              </div>
            </div>

            {/* Children */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                {t.booking.children}
              </label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setChildren(Math.max(0, children - 1))}
                  className="w-10 h-10 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-colors cursor-pointer"
                >
                  -
                </button>
                <span className="w-8 text-center font-semibold text-gray-900">
                  {children}
                </span>
                <button
                  onClick={() => setChildren(children + 1)}
                  className="w-10 h-10 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium transition-colors cursor-pointer"
                >
                  +
                </button>
                <span className="text-sm text-gray-500 ml-2">
                  × ${Math.round(tour.price * 0.5)}
                </span>
              </div>
            </div>

            {/* Total */}
            <div className="border-t border-gray-100 pt-4">
              <div className="flex justify-between items-center mb-4">
                <span className="text-gray-600 font-medium">{t.booking.total}</span>
                <span className="text-2xl font-bold text-gray-900">${total}</span>
              </div>
              <button
                onClick={() => {
                  if (canContinue) setStep(2);
                }}
                disabled={!canContinue}
                className="w-full bg-forest-700 hover:bg-forest-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white py-4 rounded-xl text-base font-semibold transition-all hover:shadow-lg hover:shadow-forest-600/20 cursor-pointer"
              >
                {t.booking.continueTo}
              </button>
            </div>
          </>
        ) : step === 2 ? (
          <>
            {/* Summary of step 1 */}
            <div className="bg-forest-50 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">{t.booking.date}</span>
                <span className="font-medium text-gray-900">{formattedDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">{t.booking.time}</span>
                <span className="font-medium text-gray-900">{time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">
                  {adults} {adults > 1 ? t.booking.adultsLabel : t.booking.adult}
                  {children > 0 && `, ${children} ${children > 1 ? t.booking.childrenLabel : t.booking.child}`}
                </span>
                <span className="font-bold text-gray-900">${total}</span>
              </div>
            </div>

            {/* First Name */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <User size={14} className="text-forest-600" />
                {t.booking.firstName}
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder={t.booking.firstNamePlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 outline-none text-sm text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Last Name */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <User size={14} className="text-forest-600" />
                {t.booking.lastName}
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder={t.booking.lastNamePlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 outline-none text-sm text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Email */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <Mail size={14} className="text-forest-600" />
                {t.booking.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.booking.emailPlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 outline-none text-sm text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Country */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <Globe size={14} className="text-forest-600" />
                {t.booking.country}
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 outline-none text-sm text-gray-900 bg-white cursor-pointer"
              >
                <option value="">{t.booking.countryPlaceholder}</option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Phone */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <Phone size={14} className="text-forest-600" />
                {t.booking.phone}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t.booking.phonePlaceholder}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 outline-none text-sm text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Pickup location */}
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-1.5">
                <MapPin size={14} className="text-forest-600" />
                {t.booking.pickupLocation}
              </label>
              <input
                type="text"
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
                placeholder={t.booking.pickupPlaceholder}
                maxLength={200}
                autoComplete="off"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-forest-500 focus:ring-2 focus:ring-forest-500/20 outline-none text-sm text-gray-900 placeholder:text-gray-400"
              />
              <p className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs leading-relaxed text-amber-900">
                <Clock size={14} className="mt-0.5 flex-shrink-0 text-amber-600" />
                {t.booking.pickupNote}
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => setStep(3)}
                disabled={!isStep2Valid}
                className="w-full bg-forest-700 hover:bg-forest-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white py-4 rounded-xl text-base font-semibold transition-all hover:shadow-lg hover:shadow-forest-600/20 cursor-pointer"
              >
                {t.booking.continueToPayment}
              </button>
              <button
                onClick={() => setStep(1)}
                className="w-full text-gray-500 hover:text-gray-700 text-sm py-2 transition-colors cursor-pointer"
              >
                {t.booking.backToDetails}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Full booking summary */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-900">{t.booking.bookingSummary}</h3>
              <div className="bg-forest-50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.tourLabel}</span>
                  <span className="font-medium text-gray-900 text-right max-w-[60%]">{tour.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.date}</span>
                  <span className="font-medium text-gray-900">{formattedDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.time}</span>
                  <span className="font-medium text-gray-900">{time}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">
                    {adults} {adults > 1 ? t.booking.adultsLabel : t.booking.adult}
                    {children > 0 && `, ${children} ${children > 1 ? t.booking.childrenLabel : t.booking.child}`}
                  </span>
                  <span className="font-bold text-gray-900">${total}</span>
                </div>
              </div>

              <h3 className="text-sm font-semibold text-gray-900">{t.booking.yourInfo}</h3>
              <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.firstName}</span>
                  <span className="font-medium text-gray-900">{firstName} {lastName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.email}</span>
                  <span className="font-medium text-gray-900">{email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.country}</span>
                  <span className="font-medium text-gray-900">{country}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">{t.booking.phone}</span>
                  <span className="font-medium text-gray-900">{phone}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-gray-600 flex-shrink-0">{t.booking.pickupLocation}</span>
                  <span className="font-medium text-gray-900 text-right break-words min-w-0">{pickup.trim()}</span>
                </div>
              </div>
              <p className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs leading-relaxed text-amber-900">
                <Clock size={14} className="mt-0.5 flex-shrink-0 text-amber-600" />
                {t.booking.pickupNote}
              </p>
            </div>

            {paymentError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
                {paymentError}
              </div>
            )}

            <div className="space-y-3">
              <button
                onClick={handlePayment}
                disabled={isProcessing}
                className="w-full bg-forest-700 hover:bg-forest-600 disabled:bg-forest-700/70 disabled:cursor-not-allowed text-white py-4 rounded-xl text-base font-semibold transition-all hover:shadow-lg hover:shadow-forest-600/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {t.booking.processing}
                  </>
                ) : (
                  <>
                    <CreditCard size={18} />
                    {t.booking.payNow} — ${total}
                  </>
                )}
              </button>
              <button
                onClick={() => setStep(2)}
                disabled={isProcessing}
                className="w-full text-gray-500 hover:text-gray-700 text-sm py-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {t.booking.backToInfo}
              </button>
            </div>
          </>
        )}

        {/* Trust signals */}
        <div className="border-t border-gray-100 pt-4 space-y-2">
          {trustSignals.map((text) => (
            <div key={text} className="flex items-center gap-2 text-xs text-gray-500">
              <Check size={14} className="text-forest-600" />
              {text}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
