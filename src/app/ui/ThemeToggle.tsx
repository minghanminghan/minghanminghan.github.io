"use client"

import Eyes from "./Eyes"
import { useTheme } from "../context/ThemeContext"

// eyes in the bottom-left corner; click to switch light/dark
export default function ThemeToggle() {
  const { toggleTheme } = useTheme()

  return (
    <div onClick={toggleTheme} data-bg-avoid className="fixed bottom-6 left-10 z-40 cursor-pointer w-12 h-12 md:w-20 md:h-20">
      <Eyes/>
    </div>
  )
}
