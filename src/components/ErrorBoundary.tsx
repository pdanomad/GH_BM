import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '알 수 없는 오류가 발생했습니다.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      let friendlyMessage = '데이터를 처리하는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.';
      if (this.state.errorMessage.includes('Missing or insufficient permissions')) {
        friendlyMessage = '접근 권한이 없거나 보안 규칙에 의해 요청이 거부되었습니다. 다시 로그인해 주세요.';
      } else if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyMessage = '일일 데이터베이스 사용 한도를 초과했습니다. 내일 다시 시도하거나 플랜을 확인해 주세요.';
      }

      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">작업을 완료할 수 없습니다</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{friendlyMessage}</p>
            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-md hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
              >
                새로고침
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
