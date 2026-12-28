import { ErrorMark } from '@/icons';

/** The red mark before the text of a toast that reports a failure. */
export function ToastErrorIcon() {
  return <ErrorMark className="h-5 w-5 shrink-0 text-[#d0021b]" />;
}
