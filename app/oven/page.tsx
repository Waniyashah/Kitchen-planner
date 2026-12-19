import QuestionCard from "@/components/QuestionCard"

export default function OvenPage() {
  return (
    <QuestionCard
      questionNumber={1}
      title="Where would you like to place the oven?"
      subtitle="You can show no preference by selecting none or all"
      optionA={{
        label: "Under the worktop",
        value: "under",
        desc: "Classic placement and easy reach, great for small kitchens",
        img: "/oven1.png",
      }}
      optionB={{
        label: "In a high cabinet",
        value: "tall",
        desc: "Placed at an ergonomic height next to the worktop",
        img: "/oven2.png",
      }}
      nextPath="/hood"
      prevPath="/"
      answerKey="oven"
    />
  )
}
