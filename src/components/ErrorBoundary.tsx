import React, { Component, ErrorInfo, ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare readonly props: Readonly<ErrorBoundaryProps>;
  state: ErrorBoundaryState = { hasError: false, errorMessage: "" };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected application error",
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("SauverPharm ErrorBoundary caught error:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-[#EDF5F1] flex items-center justify-center p-6 font-sans text-slate-800"
          dir="rtl"
        >
          <div className="bg-white border border-emerald-100 rounded-3xl shadow-xl max-w-md w-full p-8 text-center space-y-5">
            <div className="w-16 h-16 bg-rose-50 border border-rose-200 text-rose-600 rounded-2xl flex items-center justify-center mx-auto text-3xl">
              ⚠️
            </div>
            <div className="space-y-2">
              <h1 className="text-lg font-black text-slate-900">
                حدث خطأ غير متوقع في واجهة SauverPharm
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                نعتذر عن هذا الخلل المؤقت. تم حماية بياناتك، يرجى إعادة تحميل الصفحة للمتابعة بسلاسة.
              </p>
            </div>
            {this.state.errorMessage && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] font-mono text-slate-500 break-words" dir="ltr">
                {this.state.errorMessage}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              إعادة تحميل المنصة 🔄
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
