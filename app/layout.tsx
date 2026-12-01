import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "拾题 · 我的刷题空间", description: "每天一点，离掌握更近一点。个人题库、错题复习和每日练习。", icons: { icon: "/favicon.svg" } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="zh-CN"><body>{children}</body></html>; }
