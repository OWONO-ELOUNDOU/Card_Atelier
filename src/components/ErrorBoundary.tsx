import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * React ErrorBoundary catching unexpected runtime or Firestore permission errors
 * without crashing the entire studio UI.
 */
export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E6EA] rounded-2xl p-6 flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-[#171A1D]">
              Unable to complete request
            </h2>
            <p className="text-xs text-[#5A626A] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({hasError: false, message: ''})}
              className="self-start px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white cursor-pointer"
            >
              Return to Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
