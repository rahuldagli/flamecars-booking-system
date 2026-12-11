'use client';

import React from 'react';

interface BookingHeaderProps {
  mode: 'step1' | 'step2' | 'step3' | 'booked';
  onBack?: () => void;
  onSelectStep?: (step: 1 | 2) => void;
  canGoStep2?: boolean;
}

export function FlameLogoIcon({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#ED6B24"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-4 3 0-3-1-5-3-7-1 4-5 7-5 12 0 5 4 8 9 8z" />
    </svg>
  );
}

function PhoneIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

function CheckIcon({ size = 12, strokeWidth = 3.5 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export default function BookingHeader({
  mode,
  onBack,
  onSelectStep,
  canGoStep2 = false,
}: BookingHeaderProps) {
  if (mode === 'booked') {
    return (
      <header className="fc-header">
        <div className="fc-header-booked">
          <FlameLogoIcon size={20} />
          <span className="fc-brand-name fc-brand-name--sm">Flame Cars</span>
        </div>
      </header>
    );
  }

  const currentStep = mode === 'step1' ? 1 : mode === 'step2' ? 2 : 3;

  return (
    <>
      <header className="fc-header">
        {/* Mobile Header */}
        <div className="fc-header-mobile">
          {mode === 'step1' ? (
            <>
              <div className="fc-brand">
                <FlameLogoIcon size={22} />
                <span className="fc-brand-name">Flame Cars</span>
              </div>
              <a href="tel:02034008257" className="fc-call-pill">
                <PhoneIcon size={16} />
                <span>Call us</span>
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onBack}
                aria-label={mode === 'step2' ? 'Back to journey' : 'Back to cars'}
                className="fc-back-icon-btn"
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <div className="fc-brand fc-brand--center">
                <FlameLogoIcon size={20} />
                <span className="fc-brand-name fc-brand-name--sm">Flame Cars</span>
              </div>
              <a href="tel:02034008257" aria-label="Call Flame Cars" className="fc-call-circle">
                <PhoneIcon size={17} />
              </a>
            </>
          )}
        </div>

        {/* Desktop Header */}
        <div className="fc-header-desktop">
          <div className="fc-brand">
            <FlameLogoIcon size={24} />
            <span className="fc-brand-name fc-brand-name--lg">Flame Cars</span>
          </div>

          {mode !== 'step1' && (
            <ol aria-label="Booking steps" className="fc-desktop-stepper">
              <li className="fc-stepper-item fc-stepper-item--done">
                <button
                  type="button"
                  onClick={() => onSelectStep?.(1)}
                  className="fc-stepper-btn"
                >
                  <span className="fc-step-circle fc-step-circle--done">
                    <CheckIcon size={12} />
                  </span>
                  <span>Journey</span>
                </button>
              </li>

              <li aria-hidden="true" className="fc-stepper-line fc-stepper-line--active" />

              <li
                className={`fc-stepper-item ${
                  currentStep === 2 ? 'fc-stepper-item--active' : 'fc-stepper-item--done'
                }`}
              >
                {currentStep > 2 && canGoStep2 ? (
                  <button
                    type="button"
                    onClick={() => onSelectStep?.(2)}
                    className="fc-stepper-btn"
                  >
                    <span className="fc-step-circle fc-step-circle--done">
                      <CheckIcon size={12} />
                    </span>
                    <span>Car</span>
                  </button>
                ) : (
                  <span className="fc-stepper-label">
                    <span className="fc-step-circle fc-step-circle--active">2</span>
                    <span>Car</span>
                  </span>
                )}
              </li>

              <li
                aria-hidden="true"
                className={`fc-stepper-line ${
                  currentStep === 3 ? 'fc-stepper-line--active' : ''
                }`}
              />

              <li
                className={`fc-stepper-item ${
                  currentStep === 3 ? 'fc-stepper-item--active' : 'fc-stepper-item--pending'
                }`}
              >
                <span className="fc-stepper-label">
                  <span
                    className={`fc-step-circle ${
                      currentStep === 3 ? 'fc-step-circle--active' : 'fc-step-circle--pending'
                    }`}
                  >
                    3
                  </span>
                  <span>Pay</span>
                </span>
              </li>
            </ol>
          )}

          <div className="fc-header-right">
            {mode === 'step1' && <span className="fc-header-badge">TfL licensed · 24/7</span>}
            <a href="tel:02034008257" className="fc-desktop-phone">
              020 3400 8257
            </a>
          </div>
        </div>
      </header>

      {/* Mobile Progress Bar */}
      <div className="fc-mobile-progress" role="navigation" aria-label="Booking progress">
        <button
          type="button"
          onClick={() => {
            if (currentStep > 1) onSelectStep?.(1);
          }}
          className="fc-mobile-progress-seg"
          disabled={currentStep === 1}
        >
          <div className="fc-mobile-bar fc-mobile-bar--active" />
          <span
            className={`fc-mobile-seg-text ${
              currentStep === 1 ? 'fc-mobile-seg-text--active' : ''
            }`}
          >
            Journey
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (currentStep > 2 && canGoStep2) onSelectStep?.(2);
          }}
          className="fc-mobile-progress-seg"
          disabled={currentStep <= 2 || !canGoStep2}
        >
          <div
            className={`fc-mobile-bar ${currentStep >= 2 ? 'fc-mobile-bar--active' : ''}`}
          />
          <span
            className={`fc-mobile-seg-text ${
              currentStep === 2 ? 'fc-mobile-seg-text--active' : ''
            }`}
          >
            Car
          </span>
        </button>

        <div className="fc-mobile-progress-seg">
          <div
            className={`fc-mobile-bar ${currentStep >= 3 ? 'fc-mobile-bar--active' : ''}`}
          />
          <span
            className={`fc-mobile-seg-text ${
              currentStep === 3 ? 'fc-mobile-seg-text--active' : ''
            }`}
          >
            Pay
          </span>
        </div>
      </div>
    </>
  );
}
