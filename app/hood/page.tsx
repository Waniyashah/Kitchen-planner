import QuestionCard from "@/components/QuestionCard"

export default function HoodPage() {
  return (
    <QuestionCard
      questionNumber={2}
      title="Which extractor hood type do you prefer?"
      subtitle="You can show no preference by selecting none or all"
      optionA={{
        label: "Integrated",
        value: "integrated",
        desc: "Discreetly placed within the cabinet above",
        img: "/hood1.png",
      }}
      optionB={{
        label: "Wall / ceiling mounted",
        value: "wall",
        desc: "Adjustable and does not require a wall cabinet",
        img: "/hood2.png",
      }}
      nextPath="/fridge"
      prevPath="/oven"
      answerKey="hood"
    />
  )
}
