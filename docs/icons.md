# Icons

Icons are SVG files from Figma in `src/icons/svg`, imported as components from `@/icons`
([ADR 0016](adr/0016-icons-from-figma-in-src-icons.md)).

```tsx
import { Download } from '@/icons';

<Download className="h-5 w-5 text-[var(--navigation-accent)]" />;
```

- **Colour** comes from the text around the icon; set it with a `text-*` class.
- **Size** comes from `className`; without one the icon is 24 × 24 px.
- **Name:** an icon is hidden from screen readers. When it carries meaning on its own, give it an
  `aria-label`.
- A name that clashes with a component gets an alias:
  `import { Calendar as CalendarIcon } from '@/icons'`.

## Adding an icon

1. Put the file in `src/icons/svg` under the name it has in Figma.
2. Add one line to `src/icons/index.ts`.
3. Run `npx vitest run src/icons`; it checks that the file scales and takes the text colour.

## Icons in use

| Name           | File                                            | Where                                              |
| -------------- | ----------------------------------------------- | -------------------------------------------------- |
| `BarChart`     | `ing_products_chartOutline.svg`                 | FM data in the menu, FM limits, facility ratings   |
| `Basket`       | `ing_products_basketOutline.svg`                | Products in the menu                               |
| `Briefcase`    | `ming_services_businessOutline.svg`             | Customer card, facility card, facility ownership   |
| `Calendar`     | `ing_functionalities_calendarOutline.svg`       | Reviews in the menu, month and year picker         |
| `Check`        | `ing_feedback_checkMarkOutline.svg`             | Current language in the top bar                    |
| `ChevronDown`  | `ing_arrows_chevronDownOutline.svg`             | Expanding a table row, an FM section, a menu node  |
| `ChevronRight` | `ing_arrows_chevronRightOutline.svg`            | Collapsed menu node                                |
| `CreditCard`   | `ing_cards_cardOutline.svg`                     | Limits in the menu, facility credit accounts       |
| `Cross`        | `ing_characters_crossOutline.svg`               | Clearing filters, removing a column, chart details |
| `Currencies`   | `ming_transactions_multicurrencyOutline.svg`    | Facility currencies                                |
| `Download`     | `ing_functionalities_downloadOutline.svg`       | Table and chart downloads                          |
| `ErrorMark`    | `ing_notification_notificationErrorOutline.svg` | Toast of a failure                                 |
| `Filter`       | `ing_functionalities_filterOutline.svg`         | "Customize filters"                                |
| `Hide`         | `ing_functionalities_hideFilled.svg`            | Collapsing the side menu                           |
| `History`      | `ming_services_historyOutline.svg`              | "Recently viewed" in the top bar                   |
| `Home`         | `ing_goals_homeOutline.svg`                     | Customer dashboard in the menu                     |
| `IdCard`       | `ing_cards_idOutline.svg`                       | General data in the menu                           |
| `Logout`       | `ing_navigation_logoutOutline.svg`              | Logging out                                        |
| `Menu`         | `ing_navigation_menuOutline.svg`                | Drag handle of a column                            |
| `Office`       | `ing_other_officeOutline.svg`                   | Facility structure                                 |
| `People`       | `ing_persons_personsThreeOutline.svg`           | Facility borrowers                                 |
| `Plus`         | `ing_characters_plusOutline.svg`                | Adding a column                                    |
| `Refresh`      | `ing_functionalities_refreshOutline.svg`        | Refreshing data                                    |
| `Search`       | `ing_functionalities_searchOutline.svg`         | "Quick search" in the top bar                      |
| `Settings`     | `ing_functionalities_settingOutline.svg`        | List settings, profile, the portfolio menu         |
| `Shield`       | `ing_insurance_securityOutline.svg`             | CDD/CRS/FATCA in the menu, facility collaterals    |
| `Show`         | `ing_functionalities_showOutline.svg`           | Monitoring in the menu                             |
