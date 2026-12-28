"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import styles from "./hero.module.css";

const HeroPicture = dynamic(() => import("@/components/hero-picture"), { ssr: false });

export const HeroPortrait = ({ className }: { className?: string }) =>
  <span aria-hidden="true" className={cn(styles.portrait, className)}><HeroPicture /></span>;

export const HeroStanding = ({ className }: { className?: string }) =>
  <span aria-hidden="true" className={cn(styles.standing, className)}><HeroPicture /></span>;

export const HeroScene = ({ className }: { className?: string }) =>
  <span aria-hidden="true" className={cn(styles.scene, className)}><i /><HeroPicture /></span>;
