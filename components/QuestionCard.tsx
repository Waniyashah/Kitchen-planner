"use client"

import { useRouter } from "next/navigation"
import Image from "next/image"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { useAnswers } from "@/context/AnswerContext"

interface OptionConfig {
  label: string
  value: string
  desc: string
  img: string
}

interface QuestionCardProps {
  questionNumber: number
  totalQuestions?: number
  title: string
  subtitle: string
  optionA: OptionConfig
  optionB: OptionConfig
  nextPath: string
  prevPath?: string | null
  answerKey: "oven" | "hood" | "fridge" | "layout"
}

export default function QuestionCard({
  questionNumber,
  totalQuestions = 5,
  title,
  subtitle,
  optionA,
  optionB,
  nextPath,
  prevPath,
  answerKey,
}: QuestionCardProps) {
  const router = useRouter()
  const { answers, updateAnswer } = useAnswers()
  const selectedValue = answers[answerKey]

  const handleSelect = (value: string) => {
    updateAnswer(answerKey, value)
  }

  const handleNext = () => router.push(nextPath)
  const handlePrev = () => prevPath && router.push(prevPath)

  return (
    <div className="min-h-screen bg-white font-ikea text-[#484848]">
      <div className="w-full max-w-[640px] px-5 pb-16 pt-5 sm:px-10">
        {/* Question header */}
        <div className="mb-8">
          <p className="mb-4 text-[14px] font-normal leading-[21px] text-[#484848]">
            Question {questionNumber} of {totalQuestions}
          </p>
          <h1 className="mb-4 text-[24px] font-bold leading-[36px] tracking-[-0.267857px] text-[#484848]">
            {title}
          </h1>
          <p className="mb-0 text-[14px] font-normal leading-[22px] text-[#484848]">{subtitle}</p>
        </div>

        {/* Options */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[optionA, optionB].map((option) => {
            const selected = selectedValue === option.value
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                aria-label={`${option.label}. ${option.desc}`}
                onClick={() => handleSelect(option.value)}
                className={`flex w-full flex-col rounded-[4px] border-2 bg-white p-4 text-left transition-colors ${
                  selected ? "border-[#111]" : "border-[#dfdfdf] hover:border-[#767676]"
                }`}
              >
                <div className="relative mb-4 aspect-square w-full overflow-hidden bg-white">
                  <Image
                    src={option.img}
                    alt={option.label}
                    fill
                    className="object-contain"
                    sizes="(max-width: 640px) 100vw, 230px"
                  />
                </div>
                <h2 className="mb-1 text-[14px] font-bold leading-[21px] text-[#484848]">{option.label}</h2>
                <p className="mb-0 text-[14px] font-normal leading-[21px] text-[#484848]">{option.desc}</p>
              </button>
            )
          })}
        </div>

        {/* Navigation */}
        <div className="flex flex-wrap items-center gap-4">
          {prevPath && (
            <button
              type="button"
              onClick={handlePrev}
              className="flex h-14 items-center gap-2 rounded-full border-2 border-[#111] bg-white px-6 text-[14px] font-bold leading-[21px] text-[#111] transition-colors hover:bg-[#f5f5f5]"
            >
              <ArrowLeft className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
              Previous question
            </button>
          )}

          <button
            type="button"
            onClick={handleNext}
            disabled={!selectedValue}
            className="flex h-14 items-center gap-2 rounded-full bg-[#111] px-6 text-[14px] font-bold leading-[21px] text-white transition-colors hover:bg-[#484848] disabled:cursor-not-allowed disabled:bg-[#dfdfdf] disabled:text-[#767676]"
          >
            Next question
            <ArrowRight className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
