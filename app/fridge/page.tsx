import QuestionCard from "@/components/QuestionCard"

export default function FridgePage() {
  return (
    <QuestionCard
      questionNumber={3}
      title="Which type of fridge/freezer do you prefer?"
      subtitle="You can show no preference by selecting none or all"
      optionA={{
        label: "Integrated",
        value: "integrated",
        desc: "Blends in perfectly with the rest of the kitchen",
        img: "/fridge2.jpeg",
      }}
      optionB={{
        label: "Freestanding",
        value: "freestanding",
        desc: "Easy to place and move around the kitchen",
        img: "/fridge1.jpeg",
      }}
      nextPath="/summary"
      prevPath="/hood"
      answerKey="fridge"
    />
  )
}
