import React from 'react';

interface PriceInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  value: number | string | undefined;
  onChange: (value: number) => void;
}

export default function PriceInput({
  value,
  onChange,
  placeholder = '۰',
  className = '',
  disabled = false,
  ...props
}: PriceInputProps) {
  const formatWithCommas = (val: number | string | undefined): string => {
    if (val === 0 || val === '0' || val === '' || val === null || val === undefined) {
      return '';
    }
    const clean = String(val)
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[^0-9]/g, '');
    if (!clean) return '';
    return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const clean = String(raw)
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .replace(/[^0-9]/g, '');
    const num = clean === '' ? 0 : parseInt(clean, 10);
    onChange(num);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      value={formatWithCommas(value)}
      onChange={handleChange}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
      {...props}
    />
  );
}
