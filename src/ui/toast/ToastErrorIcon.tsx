import { NotificationError } from 'ing-react-icons';

/** The red mark before the text of a toast that reports a failure. */
export function ToastErrorIcon() {
  return <NotificationError aria-hidden="true" className="h-5 w-5 shrink-0 text-[#d0021b]" />;
}
