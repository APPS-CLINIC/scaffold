import { forwardRef, type ComponentType, type HTMLAttributes } from 'react';
import { cx } from './cx';

export type NavigationIconComponent = ComponentType<{ className?: string }>;

export interface NavigationIconProps extends HTMLAttributes<HTMLSpanElement> {
  icon: NavigationIconComponent;
}

/** The icon of a navigation item: white, on a circle of the navigation orange. */
export const NavigationIcon = forwardRef<HTMLSpanElement, NavigationIconProps>(
  function NavigationIcon({ icon: Icon, className, ...rest }, ref) {
    return (
      <span
        ref={ref}
        aria-hidden="true"
        className={cx(
          'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--navigation-accent)] text-white',
          className,
        )}
        {...rest}
      >
        {/* Icons of `ing-react-icons` set their own orange in `style`: only `!` overrides it. */}
        <Icon className="h-5 w-5 !text-inherit" />
      </span>
    );
  },
);
