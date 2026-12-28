import Image from "next/image"
import MovableBox from "./ui/MovableBox"

// readme box, centered in the content column. The layout follows the box's own width
// (container queries), so it re-flows when the box is resized: wide, headshot left and
// text beside it; narrow, headshot above the text.
export default function Home() {
  return (
    <div className="px-8 md:px-16 w-full md:flex-1 flex flex-col items-center justify-center">
      <MovableBox className="@container w-full max-w-3xl border border-[var(--foreground)] bg-[var(--bubble-bg)] px-6 py-5 md:px-8 md:py-6 flex flex-col justify-center overflow-hidden text-sm sm:text-base md:text-lg leading-relaxed">
        <div className="flex flex-col @[18rem]:flex-row items-center gap-6">
          <Image src="/headshot2.webp" alt="Headshot" width={240} height={320} priority className="w-full @[18rem]:w-2/5 max-w-60 h-auto"/>
          <div className="flex flex-col gap-4">
            <p>Hi! I&apos;m Andrew</p>
            <p>NYU&apos;26 BAs in CS, Math, Psychology</p>
            <p>Currently: Software Engineer @ Disney</p>
          </div>
        </div>
      </MovableBox>
    </div>
  )
}
