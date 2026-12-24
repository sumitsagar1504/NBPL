"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { links } from "./ui";
export default function Navigation() {
  const route = usePathname(),
    [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-controls="primary-navigation"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        id="primary-navigation"
        className={open ? "main-nav open" : "main-nav"}
        aria-label="Main navigation"
      >
        {links.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={route === href ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            {href === "/live" && <i className="status-dot" />}
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
