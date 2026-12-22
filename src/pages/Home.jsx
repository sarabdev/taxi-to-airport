import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';

import 'swiper/css';
import 'swiper/css/pagination';
import {
  ArrowRight,
  CheckCircle,
  Clock,
  Shield,
  Star,
  Calendar,
  Quote,
  Users,
  CarFront,
  BadgeCheck,
  Gift,
  TicketPercent,
  Mail,
  Share2,
  X,
  Plus,
  MapPin,
} from 'lucide-react';
import executiveAirportTransfers from '../assets/hero-executive-airport-transfers.png';
import groupFamilyTransfers from '../assets/hero-group-family-transfers.png';
import airportFleet from '../assets/hero-airport-fleet.png';
import welcomeRewardsBackground from '../assets/welcome-rewards-background.png';
import PlaceAutocompleteInput from '../components/PlaceAutocompleteInput';
import DateInput from '../components/DateInput';
import { MAX_STOPS, createStop, getRouteStops } from '../lib/routeStops';
import {
  PICKUP_TOO_SOON_MESSAGE,
  getEarliestPickup,
  isPickupTooSoon,
} from '../lib/bookingLeadTime';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000';

const Home = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [activePromo, setActivePromo] = useState(null);
  const [couponCode, setCouponCode] = useState('WELCOME30');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [routeError, setRouteError] = useState('');
  const [earliestPickup, setEarliestPickup] = useState(getEarliestPickup);
  // Until the customer picks a date or time, the form follows the earliest slot.
  const pickupEditedRef = useRef(false);
  const formRef = useRef(null);

  const [formData, setFormData] = useState({
    fromType: 'airport',
    fromLocation: '',
    fromPlaceId: '',
    toType: 'custom',
    toLocation: '',
    toPlaceId: '',
    stops: [],
    passengers: 1,
    luggage: 1,
    isRoundTrip: false,

    pickupDate: earliestPickup.date,
    pickupTime: earliestPickup.time,

    returnDate: '',
    returnTime: '',
  });

  // Keep the earliest allowed pickup current while the page stays open.
  useEffect(() => {
    const timer = setInterval(() => {
      const earliest = getEarliestPickup();
      setEarliestPickup(earliest);

      if (!pickupEditedRef.current) {
        setFormData((prev) =>
          isPickupTooSoon(prev.pickupDate, prev.pickupTime, earliest)
            ? { ...prev, pickupDate: earliest.date, pickupTime: earliest.time }
            : prev
        );
      }
    }, 30 * 1000);

    return () => clearInterval(timer);
  }, []);

  // Replace the browser's "value must be ... or later" warning with our own
  // message, on the date field if the day is too early, otherwise on the time.
  useEffect(() => {
    const fields = formRef.current?.elements;
    if (!fields?.pickupDate || !fields?.pickupTime) return;

    // An empty field keeps the browser's own "please fill out this field".
    const tooSoon =
      Boolean(formData.pickupDate && formData.pickupTime) &&
      isPickupTooSoon(formData.pickupDate, formData.pickupTime, earliestPickup);
    const dayTooEarly = formData.pickupDate < earliestPickup.date;

    fields.pickupDate.setCustomValidity(
      tooSoon && dayTooEarly ? PICKUP_TOO_SOON_MESSAGE : ''
    );
    fields.pickupTime.setCustomValidity(
      tooSoon && !dayTooEarly ? PICKUP_TOO_SOON_MESSAGE : ''
    );
  }, [formData.pickupDate, formData.pickupTime, earliestPickup]);

  useEffect(() => {
    if (!activePromo) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setActivePromo(null);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePromo]);

  const sliderImages = [
    {
      image: executiveAirportTransfers,
      title: 'Executive Airport Transfers',
    },
    {
      image: groupFamilyTransfers,
      title: 'Group and Family Airport Transfers',
    },
    {
      image: airportFleet,
      title: 'Your Complete Airport Fleet',
    },
  ];

  /* ========================================================= */
  /* ROUTE: PICKUP, STOPS, DESTINATION */
  /* ========================================================= */

  // Typing replaces a previously chosen place, so its place id is cleared until a
  // suggestion is picked again. This keeps the priced route in sync with the text.
  const setRoutePoint = (field, { location, placeId = '' }) => {
    setRouteError('');
    setFormData((prev) => ({
      ...prev,
      [`${field}Location`]: location,
      [`${field}PlaceId`]: placeId,
    }));
  };

  const updateStop = (stopId, changes) => {
    setRouteError('');
    setFormData((prev) => ({
      ...prev,
      stops: prev.stops.map((stop) =>
        stop.id === stopId ? { ...stop, ...changes } : stop
      ),
    }));
  };

  // Pickup + adds a stop below pickup. Destination + adds a further drop-off
  // below the destination; those rows are flagged `afterDestination` and
  // resolveRoute() turns them into the real route order on submit.
  const addStop = (position = 'end') => {
    setRouteError('');
    setFormData((prev) => {
      if (prev.stops.length >= MAX_STOPS) return prev;
      if (position === 'start') return { ...prev, stops: [createStop(), ...prev.stops] };
      return {
        ...prev,
        stops: [...prev.stops, { ...createStop(), afterDestination: true }],
      };
    });
  };

  const canAddStop = formData.stops.length < MAX_STOPS;

  const removeStop = (stopId) => {
    setRouteError('');
    setFormData((prev) => ({
      ...prev,
      stops: prev.stops.filter((stop) => stop.id !== stopId),
    }));
  };

  const pickupStops = formData.stops.filter((stop) => !stop.afterDestination);
  const dropoffStops = formData.stops.filter((stop) => stop.afterDestination);

  // `label` is the row's visible name, e.g. "Stop 1" or "Drop-off 2".
  const renderStop = (stop, label) => (
    <li key={stop.id}>
      <label htmlFor={stop.id} className="mb-2 block text-sm font-semibold text-gray-700">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-500" />
          <PlaceAutocompleteInput
            id={stop.id}
            value={stop.location}
            onTextChange={(location) => updateStop(stop.id, { location, placeId: '' })}
            onPlaceSelect={(place) => updateStop(stop.id, place)}
            placeholder={stop.afterDestination ? 'Enter next drop-off address' : 'Enter stop address'}
            className="input-field h-12 border-gray-200 pl-11 text-black focus:ring-primary-900 sm:h-14"
          />
        </div>
        <button
          type="button"
          onClick={() => removeStop(stop.id)}
          aria-label={`Remove ${label}`}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 sm:h-14 sm:w-14"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </li>
  );

  /** Returns an error message for the route, or '' when it can be priced. */
  const validateRoute = () => {
    if (!formData.fromPlaceId) {
      return 'Please choose your pickup location from the address suggestions.';
    }

    const unconfirmedPickupStop = pickupStops.findIndex(
      (stop) => stop.location.trim() && !stop.placeId
    );
    if (unconfirmedPickupStop !== -1) {
      return `Please choose stop ${unconfirmedPickupStop + 1} from the address suggestions, or remove it.`;
    }

    if (!formData.toPlaceId) {
      return 'Please choose your destination from the address suggestions.';
    }

    const unconfirmedDropoff = dropoffStops.findIndex(
      (stop) => stop.location.trim() && !stop.placeId
    );
    if (unconfirmedDropoff !== -1) {
      return `Please choose drop-off ${unconfirmedDropoff + 2} from the address suggestions, or remove it.`;
    }

    return '';
  };

  /**
   * The route in travel order. Drop-offs added below the destination come
   * after it, so the destination becomes a stop and the last filled drop-off
   * becomes the final destination. Blank rows are ignored.
   */
  const resolveRoute = () => {
    const extraDropoffs = getRouteStops({ stops: dropoffStops });
    const beforeDestination = getRouteStops({ stops: pickupStops });

    if (extraDropoffs.length === 0) {
      return {
        stops: beforeDestination,
        toLocation: formData.toLocation,
        toPlaceId: formData.toPlaceId,
      };
    }

    const finalDropoff = extraDropoffs[extraDropoffs.length - 1];
    return {
      stops: [
        ...beforeDestination,
        { location: formData.toLocation, placeId: formData.toPlaceId },
        ...extraDropoffs.slice(0, -1),
      ],
      toLocation: finalDropoff.location,
      toPlaceId: finalDropoff.placeId,
    };
  };

  /* ========================================================= */
  /* FORM SUBMIT */
  /* ========================================================= */

  const validateCoupon = async (code) => {
    const normalizedCode = code.trim().toUpperCase();

    if (!normalizedCode) throw new Error('Enter a voucher code');

    const response = await fetch(`${API_BASE}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: normalizedCode }),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'This voucher is not valid');
    }

    return result.coupon;
  };

  const handleApplyCoupon = async () => {
    setCouponLoading(true);
    setCouponError('');

    try {
      const coupon = await validateCoupon(couponCode);
      setAppliedCoupon(coupon);
      setCouponCode(coupon.code);
    } catch (error) {
      setAppliedCoupon(null);
      setCouponError(error.message || 'Unable to apply voucher');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isPickupTooSoon(formData.pickupDate, formData.pickupTime, getEarliestPickup())) {
      setRouteError(PICKUP_TOO_SOON_MESSAGE);
      return;
    }

    const routeValidationError = validateRoute();
    if (routeValidationError) {
      setRouteError(routeValidationError);
      return;
    }

    // Blank stop rows are ignored; only confirmed stops are priced and booked.
    const { stops, toLocation, toPlaceId } = resolveRoute();

    setLoading(true);

    let confirmedCoupon = appliedCoupon;
    const normalizedCouponCode = couponCode.trim().toUpperCase();

    if (normalizedCouponCode && confirmedCoupon?.code !== normalizedCouponCode) {
      try {
        confirmedCoupon = await validateCoupon(normalizedCouponCode);
        setAppliedCoupon(confirmedCoupon);
        setCouponCode(confirmedCoupon.code);
        setCouponError('');
      } catch (error) {
        setAppliedCoupon(null);
        setCouponError(error.message || 'Unable to apply voucher');
        setLoading(false);
        return;
      }
    }

    let pricing = null;

    if (formData.fromPlaceId && toPlaceId) {
      try {
        const res = await fetch(`${API_BASE}/api/pricing/distance`, {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            fromPlaceId: formData.fromPlaceId,
            toPlaceId,
            stops,
            isRoundTrip: formData.isRoundTrip,
          }),
        });

        pricing = await res.json();
      } catch (err) {
        console.error('Pricing API failed', err);
      }
    }

    localStorage.setItem(
      'bookingData',
      JSON.stringify({
        ...formData,
        toLocation,
        toPlaceId,
        stops,
        pricing,
        couponCode: confirmedCoupon?.code || null,
      })
    );

    setLoading(false);

    navigate('/booking/cars');
  };

  /* ========================================================= */
  /* FORM CHANGE */
  /* ========================================================= */

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === 'pickupDate' || name === 'pickupTime') {
      pickupEditedRef.current = true;
      setRouteError('');
    }

    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  return (
    <div className="min-h-screen overflow-hidden bg-surface-light">
      {/* ========================================================= */}
      {/* HERO + BOOKING SECTION */}
      {/* ========================================================= */}

      <section className="relative overflow-hidden bg-hero-gradient text-white">
        {/* Overlay */}
        <div className="absolute inset-0 bg-black/50"></div>

        {/* Glow */}
        <div className="absolute right-[-180px] top-[-120px] h-[320px] w-[320px] rounded-full bg-accent-500/10 blur-3xl sm:right-[-120px] sm:h-[480px] sm:w-[480px] lg:right-0 lg:top-0 lg:h-[600px] lg:w-[600px]"></div>

        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-10">
            {/* LEFT SIDE - FORM */}
            <div className="relative z-10 w-full">
              <div className="mb-5 flex flex-wrap items-center gap-3 sm:mb-6 sm:gap-4">
                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-2 backdrop-blur-md sm:px-4">
                  <BadgeCheck className="h-4 w-4 shrink-0 text-accent-400" />
                  <span className="text-xs font-medium text-white sm:text-sm">
                    Trusted By 10,000+ Travelers
                  </span>
                </div>

                <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-2 backdrop-blur-md sm:px-4">
                  <Star className="h-4 w-4 shrink-0 fill-yellow-400 text-yellow-400" />
                  <span className="text-xs font-medium text-white sm:text-sm">
                    4.9 Google Rating
                  </span>
                </div>
              </div>

              <div className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-premium sm:rounded-[32px]">
                <div className="bg-primary-900 px-5 py-5 sm:px-8 sm:py-6">
                  <h2 className="text-2xl font-bold text-white sm:text-3xl">
                    Book Your Airport Transfer
                  </h2>

                  <p className="mt-2 text-sm text-gray-300 sm:text-base">
                    Fast, secure, and fixed-price bookings
                  </p>
                </div>

                <form ref={formRef} onSubmit={handleSubmit} className="space-y-5 p-5 sm:space-y-7 sm:p-8 lg:p-10">
                  {/* AIRPORT */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700 sm:mb-3">
                      Pickup Location
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <PlaceAutocompleteInput
                          name="fromLocation"
                          value={formData.fromLocation}
                          onTextChange={(location) => setRoutePoint('from', { location })}
                          onPlaceSelect={(place) => setRoutePoint('from', place)}
                          placeholder="Enter pickup address"
                          className="input-field h-12 border-gray-200 text-black focus:ring-primary-900 sm:h-14"
                          required
                        />
                      </div>
                      <AddStopButton
                        onClick={() => addStop('start')}
                        disabled={!canAddStop}
                        label="Add a stop after pickup"
                      />
                    </div>
                  </div>

                  {/* STOPS (added from pickup) */}
                  {pickupStops.length > 0 && (
                    <ol className="space-y-3" aria-label="Stops">
                      {pickupStops.map((stop, i) => renderStop(stop, `Stop ${i + 1}`))}
                    </ol>
                  )}

                  {!canAddStop && (
                    <p className="text-xs text-gray-500">
                      You can add up to {MAX_STOPS} stops.
                    </p>
                  )}

                  {/* DESTINATION */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700 sm:mb-3">
                      Destination
                    </label>

                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <PlaceAutocompleteInput
                          name="toLocation"
                          value={formData.toLocation}
                          onTextChange={(location) => setRoutePoint('to', { location })}
                          onPlaceSelect={(place) => setRoutePoint('to', place)}
                          placeholder="Enter your destination"
                          className="input-field h-12 border-gray-200 text-black focus:ring-primary-900 sm:h-14"
                          required
                        />
                      </div>
                      <AddStopButton
                        onClick={() => addStop('end')}
                        disabled={!canAddStop}
                        label="Add a new drop-off after this destination"
                      />
                    </div>

                    {/* Drop-offs added with the destination + appear below it. */}
                    {dropoffStops.length > 0 && (
                      <ol className="mt-3 space-y-3" aria-label="Further drop-offs">
                        {dropoffStops.map((stop, i) => renderStop(stop, `Drop-off ${i + 2}`))}
                      </ol>
                    )}
                  </div>

                  {routeError && (
                    <p role="alert" className="text-sm font-medium text-red-600">
                      {routeError}
                    </p>
                  )}

                  {/* VOUCHER */}
                  <div>
                    <label htmlFor="voucher-code" className="mb-2 block text-sm font-semibold text-gray-700 sm:mb-3">
                      Voucher Code <span className="font-normal text-gray-400">(optional)</span>
                    </label>
                    <div className={`rounded-2xl border p-3 transition ${appliedCoupon ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <div className="relative min-w-0 flex-1">
                          <TicketPercent className={`pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 ${appliedCoupon ? 'text-green-600' : 'text-accent-500'}`} />
                          <input
                            id="voucher-code"
                            type="text"
                            value={couponCode}
                            onChange={(event) => {
                              setCouponCode(event.target.value.toUpperCase());
                              setAppliedCoupon(null);
                              setCouponError('');
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                handleApplyCoupon();
                              }
                            }}
                            placeholder="Enter voucher code"
                            autoComplete="off"
                            disabled={couponLoading || loading}
                            className="h-12 w-full rounded-xl border border-gray-200 bg-white pl-12 pr-4 font-bold uppercase tracking-wide text-primary-900 outline-none transition focus:border-accent-500 focus:ring-4 focus:ring-accent-500/10 disabled:opacity-60"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={couponLoading || loading || !couponCode.trim()}
                          className="h-12 rounded-xl bg-accent-500 px-6 font-bold text-primary-950 transition hover:bg-accent-400 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {couponLoading ? 'Checking...' : appliedCoupon ? 'Applied' : 'Apply'}
                        </button>
                      </div>

                      {couponError && (
                        <p className="mt-2 text-sm font-medium text-red-600">{couponError}</p>
                      )}

                      {appliedCoupon && !couponError && (
                        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-green-700">
                          <CheckCircle className="h-4 w-4" />
                          Voucher {appliedCoupon.code} will be applied to eligible vehicle prices.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* DATE & TIME */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700 sm:mb-3">
                      <Calendar className="mr-2 inline h-4 w-4 text-black" />
                      Pickup Date & Time
                    </label>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                      {/* DATE */}
                      <DateInput
                        name="pickupDate"
                        value={formData.pickupDate}
                        onChange={handleChange}
                        min={earliestPickup.date}
                        placeholder="Select pickup date"
                        required
                      />

                      {/* TIME */}
                      <div className="relative">
                        <input
                          type="time"
                          name="pickupTime"
                          value={formData.pickupTime}
                          onChange={handleChange}
                          onClick={(e) => e.currentTarget.showPicker?.()}
                          step="300"
                          min={
                            formData.pickupDate === earliestPickup.date
                              ? earliestPickup.time
                              : undefined
                          }
                          className={`peer input-field ios-date-input min-h-12 w-full cursor-pointer border-gray-200 focus:ring-primary-900 sm:min-h-14 ${formData.pickupTime ? 'text-black' : 'text-transparent'
                            }`}
                          required
                        />

                        {!formData.pickupTime && (
                          <span className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-sm text-gray-400 peer-focus:hidden sm:text-base">
                            Select pickup time
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* SUBMIT */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center rounded-2xl bg-primary-900 px-5 py-4 text-sm font-bold text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:bg-primary-800 hover:shadow-premium disabled:cursor-not-allowed disabled:opacity-70 sm:px-8 sm:py-5 sm:text-base"
                  >
                    {loading ? (
                      'Checking Availability...'
                    ) : (
                      <>
                        Find Available Vehicles

                        <ArrowRight className="ml-3 h-5 w-5" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* RIGHT SIDE - SLIDER */}
            <div className="relative w-full lg:block">
              <div className="absolute -inset-4 rounded-[40px] bg-accent-500/10 blur-2xl"></div>

              <div className="relative rounded-[24px] border border-white/10 bg-white/10 p-3 shadow-premium backdrop-blur-md sm:rounded-[32px] sm:p-4">
                <Swiper
                  modules={[Autoplay, Pagination]}
                  autoplay={{
                    delay: 3500,
                    disableOnInteraction: false,
                  }}
                  pagination={{
                    clickable: true,
                  }}
                  loop
                  className="aspect-[36/29] rounded-2xl lg:h-[620px] lg:aspect-auto"
                >
                  {sliderImages.map((slide) => (
                    <SwiperSlide key={slide.title}>
                      <div className="relative h-full overflow-hidden rounded-2xl bg-primary-950">
                        <img
                          src={slide.image}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
                        />

                        <div className="absolute inset-0 bg-primary-950/25"></div>

                        <img
                          src={slide.image}
                          alt={slide.title}
                          className="relative h-full w-full object-contain"
                        />
                      </div>
                    </SwiperSlide>
                  ))}
                </Swiper>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* TRUST & REVIEWS */}
      {/* ========================================================= */}

      <section className="pb-16 pt-8 sm:pb-20 lg:pb-24 lg:pt-0">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-[24px] border border-gray-100 bg-white shadow-premium sm:rounded-[32px]">
            {/* HEADER */}
            <div className="border-b border-gray-100 px-5 pb-7 pt-8 sm:px-8 sm:pb-8 sm:pt-10 lg:px-12">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-900 sm:mb-5">
                    <BadgeCheck className="h-4 w-4 text-accent-500" />

                    Trusted By Thousands Of Travelers
                  </div>

                  <h2 className="text-3xl font-black leading-tight text-primary-900 sm:text-4xl md:text-5xl">
                    Real Customer Reviews
                  </h2>

                  <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-600 sm:mt-5 sm:text-xl">
                    Verified experiences from travelers who trust Zalt
                    for reliable and luxury airport transportation.
                  </p>
                </div>

                {/* OVERALL RATING */}
                <div className="w-full rounded-[24px] bg-primary-900 px-6 py-6 text-white shadow-card sm:w-auto sm:min-w-[240px] sm:rounded-[28px] sm:px-8 sm:py-7">
                  <div className="mb-4 flex items-center justify-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className="h-5 w-5 fill-accent-400 text-accent-400"
                      />
                    ))}
                  </div>

                  <div className="text-center">
                    <div className="text-4xl font-black sm:text-5xl">
                      4.9
                    </div>

                    <p className="mt-2 text-sm text-gray-300">
                      Average Customer Rating
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* REVIEW PLATFORMS */}
            <div className="grid grid-cols-1 lg:grid-cols-2">
              {/* GOOGLE */}
              <a
                href="#"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative border-b border-gray-100 p-5 transition-all duration-300 hover:bg-gray-50 sm:p-8 lg:border-b-0 lg:border-r lg:p-10"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-50/0 via-blue-50/40 to-blue-50/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"></div>

                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 sm:h-16 sm:w-16">
                    <img
                      src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg"
                      alt="Google Reviews"
                      className="h-7 w-7 sm:h-8 sm:w-8"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-4 flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-black text-primary-900 sm:text-2xl">
                          Google Reviews
                        </h3>

                        <p className="mt-1 text-sm text-gray-500 sm:text-base">
                          Based on verified customer experiences
                        </p>
                      </div>

                      <ArrowRight className="h-5 w-5 shrink-0 text-gray-400 transition-all duration-300 group-hover:translate-x-1 group-hover:text-primary-900" />
                    </div>

                    <div className="mb-5 flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className="h-4 w-4 fill-yellow-400 text-yellow-400 sm:h-5 sm:w-5"
                          />
                        ))}
                      </div>

                      <span className="text-base font-bold text-primary-900 sm:ml-2 sm:text-lg">
                        4.9/5
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-5 sm:flex sm:items-center sm:gap-8">
                      <div>
                        <div className="text-xl font-black text-primary-900 sm:text-2xl">
                          2,000+
                        </div>

                        <p className="mt-1 text-sm text-gray-500">
                          Verified Reviews
                        </p>
                      </div>

                      <div>
                        <div className="text-xl font-black text-primary-900 sm:text-2xl">
                          99%
                        </div>

                        <p className="mt-1 text-sm text-gray-500">
                          Satisfaction Rate
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </a>

              {/* TRUSTPILOT */}
              <a
                href="#"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative p-5 transition-all duration-300 hover:bg-gray-50 sm:p-8 lg:p-10"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-green-50/0 via-green-50/40 to-green-50/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"></div>

                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-green-500 text-2xl font-black text-white shadow-soft sm:h-16 sm:w-16 sm:text-3xl">
                    ★
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-4 flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-black text-primary-900 sm:text-2xl">
                          Trustpilot
                        </h3>

                        <p className="mt-1 text-sm text-gray-500 sm:text-base">
                          Independent customer review platform
                        </p>
                      </div>

                      <ArrowRight className="h-5 w-5 shrink-0 text-gray-400 transition-all duration-300 group-hover:translate-x-1 group-hover:text-primary-900" />
                    </div>

                    <div className="mb-5 flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className="h-4 w-4 fill-green-500 text-green-500 sm:h-5 sm:w-5"
                          />
                        ))}
                      </div>

                      <span className="text-base font-bold text-primary-900 sm:ml-2 sm:text-lg">
                        Excellent
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-5 sm:flex sm:items-center sm:gap-8">
                      <div>
                        <div className="text-xl font-black text-primary-900 sm:text-2xl">
                          1,500+
                        </div>

                        <p className="mt-1 text-sm text-gray-500">
                          Trusted Reviews
                        </p>
                      </div>

                      <div>
                        <div className="text-xl font-black text-primary-900 sm:text-2xl">
                          24/7
                        </div>

                        <p className="mt-1 text-sm text-gray-500">
                          Customer Support
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </a>
            </div>

            {/* BOTTOM STATS */}
            <div className="grid grid-cols-1 gap-7 border-t border-gray-100 bg-gray-50/70 px-5 py-8 text-center sm:grid-cols-2 sm:px-8 sm:py-10 lg:grid-cols-4 lg:gap-10">
              <div>
                <div className="mb-3 flex justify-center sm:mb-4">
                  <Users className="h-7 w-7 text-accent-500" />
                </div>

                <h3 className="text-2xl font-black text-primary-900 sm:text-3xl">
                  10K+
                </h3>

                <p className="mt-1 text-gray-500">
                  Happy Travelers
                </p>
              </div>

              <div>
                <div className="mb-3 flex justify-center sm:mb-4">
                  <Shield className="h-7 w-7 text-accent-500" />
                </div>

                <h3 className="text-2xl font-black text-primary-900 sm:text-3xl">
                  Licensed
                </h3>

                <p className="mt-1 text-gray-500">
                  Fully Insured
                </p>
              </div>

              <div>
                <div className="mb-3 flex justify-center sm:mb-4">
                  <Clock className="h-7 w-7 text-accent-500" />
                </div>

                <h3 className="text-2xl font-black text-primary-900 sm:text-3xl">
                  24/7
                </h3>

                <p className="mt-1 text-gray-500">
                  Customer Support
                </p>
              </div>

              <div>
                <div className="mb-3 flex justify-center sm:mb-4">
                  <CheckCircle className="h-7 w-7 text-accent-500" />
                </div>

                <h3 className="text-2xl font-black text-primary-900 sm:text-3xl">
                  99%
                </h3>

                <p className="mt-1 text-gray-500">
                  On-Time Pickup
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* REWARDS SECTION */}
      {/* ========================================================= */}

      <section className="pb-16 sm:pb-20 lg:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative">
            {/* BACKGROUND SHAPES */}
            <div className="absolute -left-8 -top-8 h-40 w-40 rounded-[40px] bg-purple-200/60 blur-sm sm:h-72 sm:w-72"></div>

            <div className="absolute -bottom-8 -right-8 h-40 w-40 rounded-[40px] bg-emerald-200/60 blur-sm sm:h-72 sm:w-72"></div>

            {/* MAIN CARD */}
            <div className="relative rounded-[24px] border border-gray-100 bg-white p-4 shadow-[0_20px_60px_rgba(0,0,0,0.12)] sm:rounded-[32px] sm:p-6 lg:p-8">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
                {/* ========================================================= */}
                {/* LEFT CARD */}
                {/* ========================================================= */}

                <div className="group relative min-h-[300px] overflow-hidden rounded-[24px] sm:min-h-[340px] sm:rounded-[28px]">
                  <img
                    src={welcomeRewardsBackground}
                    alt="Passenger receiving a rewards card during an airport transfer"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  {/* DARK OVERLAY */}
                  <div className="absolute inset-0 bg-black/50"></div>

                  {/* CONTENT */}
                  <div className="relative flex h-full flex-col justify-end p-5 sm:p-8">
                    <div className="max-w-md">
                      <h3 className="mb-4 text-3xl font-black leading-tight text-white sm:mb-5 sm:text-4xl">
                        Welcome{' '}

                        <span className="rounded-2xl bg-accent-500 px-3 py-1 text-primary-950 hover:bg-accent-400 sm:px-4">
                          Rewards
                        </span>
                      </h3>

                      <p className="mb-6 text-base leading-relaxed text-gray-200 sm:mb-8 sm:text-lg">
                        Turn rides into rewards. Earn cashback and exclusive perks
                        every time you travel with us.
                      </p>

                      <button
                        type="button"
                        onClick={() => setActivePromo('rewards')}
                        className="inline-flex w-full items-center justify-center rounded-2xl bg-primary-900 px-6 py-4 text-sm font-bold text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:bg-primary-800 hover:shadow-premium sm:w-auto sm:px-8 sm:py-5 sm:text-base"
                      >
                        Start Earning

                        <ArrowRight className="ml-3 h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* ========================================================= */}
                {/* RIGHT CARD */}
                {/* ========================================================= */}

                <div className="group relative min-h-[300px] overflow-hidden rounded-[24px] sm:min-h-[340px] sm:rounded-[28px]">
                  <img
                    src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?q=80&w=1600&auto=format&fit=crop"
                    alt="Refer Friends"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  {/* DARK OVERLAY */}
                  <div className="absolute inset-0 bg-black/55"></div>

                  {/* CONTENT */}
                  <div className="relative flex h-full flex-col justify-end p-5 sm:p-8">
                    <div className="max-w-md">
                      <h3 className="mb-4 text-3xl font-black leading-tight text-white sm:mb-5 sm:text-4xl">
                        Refer & Earn
                      </h3>

                      <p className="mb-6 text-base leading-relaxed text-gray-200 sm:mb-8 sm:text-lg">
                        Invite friends and family to enjoy hassle-free airport
                        transfers and receive rewards for every referral.
                      </p>

                      <button
                        type="button"
                        onClick={() => setActivePromo('referral')}
                        className="inline-flex w-full items-center justify-center rounded-2xl bg-primary-900 px-6 py-4 text-sm font-bold text-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:bg-primary-800 hover:shadow-premium sm:w-auto sm:px-8 sm:py-5 sm:text-base"
                      >
                        Invite Friends

                        <ArrowRight className="ml-3 h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* FEATURES */}
      {/* ========================================================= */}

      <section className="pb-16 sm:pb-20 lg:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-16 lg:mb-20">
            <h2 className="mb-4 text-3xl font-black text-primary-900 sm:mb-6 sm:text-4xl md:text-5xl">
              Why Travelers Choose Us
            </h2>

            <p className="text-base leading-relaxed text-gray-600 sm:text-xl">
              Experience premium airport transportation designed for comfort,
              punctuality, and complete peace of mind.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4 xl:gap-8">
            {[
              {
                icon: CheckCircle,
                title: 'Reliable Service',
                desc: 'Professional chauffeurs with industry-leading punctuality.',
              },

              {
                icon: Clock,
                title: '24/7 Availability',
                desc: 'Available anytime for early flights and late arrivals.',
              },

              {
                icon: Shield,
                title: 'Safe & Secure',
                desc: 'Licensed, insured, and regularly maintained vehicles.',
              },

              {
                icon: CarFront,
                title: 'Luxury Fleet',
                desc: 'Premium executive vehicles with maximum comfort.',
              },
            ].map((feature, index) => (
              <div
                key={index}
                className="group rounded-[24px] border border-gray-100 bg-white p-6 shadow-soft transition-all duration-500 hover:-translate-y-2 hover:shadow-premium sm:rounded-[28px] sm:p-8"
              >
                <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-900 text-accent-400 transition-transform duration-300 group-hover:scale-110 sm:mb-6 sm:h-16 sm:w-16">
                  <feature.icon className="h-7 w-7 sm:h-8 sm:w-8" />
                </div>

                <h3 className="mb-3 text-xl font-bold text-primary-900 sm:mb-4 sm:text-2xl">
                  {feature.title}
                </h3>

                <p className="leading-relaxed text-gray-600">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* TESTIMONIALS */}
      {/* ========================================================= */}

      <section className="pb-16 sm:pb-20 lg:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center sm:mb-16 lg:mb-20">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-blue-50 px-5 py-2 text-sm font-semibold text-blue-700 sm:mb-6">
              <BadgeCheck className="h-4 w-4" />

              Verified Google Reviews
            </div>

            <h2 className="mb-4 text-3xl font-black text-primary-900 sm:mb-6 sm:text-4xl md:text-5xl">
              Trusted By Thousands Of Travelers
            </h2>

            <p className="text-base text-gray-600 sm:text-xl">
              Real customer experiences from verified Google reviews.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-3 lg:gap-8">
            {[
              {
                name: 'Michael Carter',
                review:
                  'Outstanding airport transfer service. Driver arrived early and the vehicle was immaculate.',
              },

              {
                name: 'Sophia Williams',
                review:
                  'Professional experience from start to finish. Booking was incredibly smooth.',
              },

              {
                name: 'Daniel Roberts',
                review:
                  'Best airport transfer company I’ve used. Highly reliable and premium quality.',
              },
            ].map((item, index) => (
              <div
                key={index}
                className="rounded-[24px] border border-gray-100 bg-white p-6 shadow-soft transition-all duration-300 hover:shadow-premium sm:rounded-[28px] sm:p-8"
              >
                <Quote className="mb-5 h-9 w-9 text-accent-400 sm:mb-6 sm:h-10 sm:w-10" />

                <p className="mb-6 text-base leading-relaxed text-gray-700 sm:mb-8 sm:text-lg">
                  "{item.review}"
                </p>

                <div className="border-t border-gray-100 pt-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="font-bold text-primary-900">
                        {item.name}
                      </h4>

                      <p className="mt-1 text-sm text-gray-500">
                        Verified Google Review
                      </p>
                    </div>

                    <img
                      src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg"
                      alt="Google"
                      className="h-5 w-5 shrink-0"
                    />
                  </div>

                  <div className="mt-4 flex">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className="h-4 w-4 fill-yellow-400 text-yellow-400"
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* FINAL CTA */}
      {/* ========================================================= */}

      <section className="bg-hero-gradient py-16 text-white sm:py-20 lg:py-24">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="mb-4 text-3xl font-black sm:mb-6 sm:text-4xl md:text-5xl">
            Ready To Travel In Comfort?
          </h2>

          <p className="mx-auto mb-8 max-w-3xl text-base text-gray-300 sm:mb-10 sm:text-xl">
            Book your premium airport transfer today and experience luxury
            transportation with fixed pricing and professional service.
          </p>

          <button
            onClick={() =>
              window.scrollTo({
                top: 700,
                behavior: 'smooth',
              })
            }
            className="inline-flex w-full items-center justify-center rounded-2xl bg-accent-500 px-6 py-4 text-sm font-bold text-primary-950 shadow-premium transition-all duration-300 hover:-translate-y-1 hover:bg-accent-400 sm:w-auto sm:px-10 sm:py-5 sm:text-base"
          >
            Book Your Ride Now

            <ArrowRight className="ml-3 h-5 w-5" />
          </button>
        </div>
      </section>

      {activePromo && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-primary-950/75 p-4 backdrop-blur-sm sm:p-6"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setActivePromo(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="promo-dialog-title"
            className="relative w-full max-w-md overflow-hidden rounded-[24px] border border-white/10 bg-white shadow-premium sm:rounded-[28px]"
          >
            <div className="bg-hero-gradient px-5 pb-5 pt-5 text-white sm:px-6 sm:pb-6 sm:pt-6">
              <button
                type="button"
                onClick={() => setActivePromo(null)}
                aria-label="Close popup"
                className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-white transition-colors hover:bg-white/20 sm:right-5 sm:top-5"
              >
                <X className="h-5 w-5" />
              </button>

              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-500 text-primary-950 shadow-card">
                {activePromo === 'rewards' ? (
                  <Gift className="h-6 w-6" />
                ) : (
                  <Share2 className="h-6 w-6" />
                )}
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent-400">
                {activePromo === 'rewards' ? 'Rewards support' : 'Refer & Earn'}
              </p>

              <h2 id="promo-dialog-title" className="pr-10 text-xl font-black leading-tight sm:text-2xl">
                {activePromo === 'rewards'
                  ? 'Check your journey rewards'
                  : 'Get your personal referral code'}
              </h2>
            </div>

            <div className="p-5 sm:p-6">
              {activePromo === 'rewards' ? (
                <>
                  <p className="text-sm leading-6 text-gray-600">
                    After your journey is complete, email our support team to check your available rewards.
                  </p>

                  <div className="my-4 rounded-2xl border border-gray-100 bg-gray-50 p-4">
                    <p className="mb-2 text-sm font-bold text-primary-900">Please include:</p>
                    <ul className="space-y-1 text-sm leading-6 text-gray-600">
                      <li>• Your booking reference</li>
                      <li>• The email used for your booking</li>
                      <li>• Your completed journey date</li>
                    </ul>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm leading-6 text-gray-600">
                    Email support to request your referral code, then share it with friends or family.
                  </p>

                  <div className="my-4 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm leading-6 text-gray-600">
                    Ask your friend to quote the code when contacting support about their booking. Rewards are confirmed after their completed journey.
                  </div>
                </>
              )}

              <a
                href={
                  activePromo === 'rewards'
                    ? 'mailto:support@zalt.uk?subject=Rewards%20enquiry&body=Hello%20Zalt%2C%0A%0AI%20would%20like%20to%20check%20the%20rewards%20available%20for%20my%20completed%20journey.%0A%0ABooking%20reference%3A%0AEmail%20used%20for%20booking%3A%0AJourney%20date%3A%0A'
                    : 'mailto:support@zalt.uk?subject=Referral%20code%20request&body=Hello%20Zalt%2C%0A%0AI%20would%20like%20to%20request%20a%20personal%20referral%20code.%0A%0AName%3A%0AEmail%20used%20for%20booking%3A%0ARecent%20booking%20reference%20(if%20available)%3A%0A'
                }
                className="inline-flex w-full items-center justify-center rounded-2xl bg-primary-900 px-6 py-4 text-sm font-bold text-white shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-800 sm:text-base"
              >
                <Mail className="mr-3 h-5 w-5 text-accent-400" />
                Email support@zalt.uk
              </a>

              <button
                type="button"
                onClick={() => setActivePromo(null)}
                className="mt-3 w-full rounded-2xl px-6 py-3 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-50 hover:text-primary-900"
              >
                Maybe later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Home;

function AddStopButton({ onClick, disabled, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={disabled ? 'Maximum stops reached' : label}
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-200 text-primary-900 transition hover:border-accent-500 hover:bg-accent-50 hover:text-accent-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:bg-transparent disabled:hover:text-primary-900 sm:h-14 sm:w-14"
    >
      <Plus className="h-5 w-5" />
    </button>
  );
}
