"use client";

import dynamic from "next/dynamic";
import type { HeroLook } from "@/components/hero-picture";
import { cn } from "@/lib/utils";
import styles from "./hero.module.css";

const HeroPicture = dynamic(() => import("@/components/hero-picture"), { ssr: false });

export const HeroPortrait = ({ framed, look, className }: { framed?: boolean; look?: HeroLook; className?: string }) =>
  <span aria-hidden="true" className={cn(styles.portrait, framed && styles.framed, className)}><HeroPicture look={look} /></span>;

export const HeroStanding = ({ className }: { className?: string }) =>
  <span aria-hidden="true" className={cn(styles.standing, className)}><HeroPicture /></span>;

export const HeroScene = ({ className }: { className?: string }) =>
  <span aria-hidden="true" className={cn(styles.scene, className)}><i /><HeroPicture /></span>;
