import { formatDisplayDate } from '../lib/dateFormat';

/**
 * A date field that always shows DD/MM/YYYY. The browser's own date input
 * displays dates in the device's language (MM/DD/YYYY on US settings), so its
 * text is hidden and the formatted date is drawn on top. The browser's
 * calendar still opens on click and the value stays "YYYY-MM-DD".
 */
const DateInput = ({ value, placeholder, className = '', ...inputProps }) => (
  <div className="relative">
    <input
      type="date"
      value={value}
      onClick={(e) => e.currentTarget.showPicker?.()}
      className={`input-field ios-date-input min-h-12 w-full cursor-pointer border-gray-200 text-transparent caret-transparent focus:ring-primary-900 sm:min-h-14 ${className}`}
      {...inputProps}
    />

    <span
      aria-hidden="true"
      className={`pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-sm sm:text-base ${value ? 'text-black' : 'text-gray-400'
        }`}
    >
      {value ? formatDisplayDate(value) : placeholder}
    </span>
  </div>
);

export default DateInput;
