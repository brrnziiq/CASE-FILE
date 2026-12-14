export type QuiplashQuestionCategory = "general" | "personal";
export type QuiplashQuestionType = "open" | "fill";

export type QuiplashQuestion = {
  id: number;
  prompt: string;
  type: QuiplashQuestionType;
  category: QuiplashQuestionCategory;
};

// 120 исходных вопросов Quiplash.
export const QUIPLASH_QUESTIONS: QuiplashQuestion[] = [
  { id: 1, prompt: "Какую фразу нельзя произносить во время первого свидания?", type: "open", category: "general" },
  { id: 2, prompt: "Что категорически нельзя покупать в обычном супермаркете?", type: "open", category: "general" },
  { id: 3, prompt: "Худшее, что можно сказать на собеседовании.", type: "open", category: "general" },
  { id: 4, prompt: "Что хуже всего написать человеку после первого свидания?", type: "open", category: "general" },
  { id: 5, prompt: "Что точно не стоит гуглить на чужом компьютере?", type: "open", category: "general" },
  { id: 6, prompt: "Если бы историческая личность завела TikTok, кто бы набрал больше подписчиков?", type: "open", category: "general" },
  { id: 7, prompt: "Какое название подошло бы реалити-шоу о твоей жизни?", type: "open", category: "general" },
  { id: 8, prompt: "Самое подозрительное название для детского сада", type: "open", category: "general" },
  { id: 9, prompt: "Что было бы написано на твоей надгробной табличке?", type: "open", category: "general" },
  { id: 10, prompt: "Самая неуместная фраза на похоронах.", type: "open", category: "general" },
  { id: 11, prompt: "Что нельзя говорить человеку, который только что вышел из тюрьмы?", type: "open", category: "general" },
  { id: 12, prompt: "Какую фразу точно не хочется услышать от своего хирурга?", type: "open", category: "general" },
  { id: 13, prompt: "Какой бизнес лучше всего открыть человеку без моральных принципов?", type: "open", category: "general" },
  { id: 14, prompt: "Худший подарок на свадьбу.", type: "open", category: "general" },
  { id: 15, prompt: "Какую услугу мог бы предлагать самый сомнительный психолог?", type: "open", category: "general" },
  { id: 16, prompt: "Какой самый неудачный слоган мог бы быть у похоронного бюро?", type: "open", category: "general" },
  { id: 17, prompt: "Что точно не стоит писать в анкете на сайте знакомств?", type: "open", category: "general" },
  { id: 18, prompt: "Какую фразу нельзя произносить во время задержания?", type: "open", category: "general" },
  { id: 19, prompt: "Какой самый подозрительный предмет можно найти в дамской сумочке?", type: "open", category: "general" },
  { id: 20, prompt: "Худшее название для приложения знакомств.", type: "open", category: "general" },
  { id: 21, prompt: "Что могло бы стать последним сообщением в семейном чате?", type: "open", category: "general" },
  { id: 22, prompt: "Какую фразу лучше не произносить, когда тебя знакомят с родителями партнёра?", type: "open", category: "general" },
  { id: 23, prompt: "Худшее название для дизайн-студии.", type: "open", category: "general" },
  { id: 24, prompt: "Какую фразу лучше не произносить на защите диплома?", type: "open", category: "general" },
  { id: 25, prompt: "Какую фразу нельзя услышать от преподавателя перед просмотром диплома?", type: "open", category: "general" },
  { id: 26, prompt: "Что на самом деле означает фраза «у нас молодая и дружная команда» в вакансии дизайнера?", type: "open", category: "general" },
  { id: 27, prompt: "Какой самый неудачный способ объявить о разводе?", type: "open", category: "general" },
  { id: 28, prompt: "Что нельзя говорить человеку, который только что потерял работу?", type: "open", category: "general" },
  { id: 29, prompt: "Какой самый сомнительный способ разбогатеть за неделю?", type: "open", category: "general" },
  { id: 30, prompt: "Что точно не хочется увидеть в истории браузера своего партнёра?", type: "open", category: "general" },
  { id: 31, prompt: "Какой самый неподходящий подарок можно подарить бывшему?", type: "open", category: "general" },
  { id: 32, prompt: "Какую фразу лучше не произносить во время семейного ужина?", type: "open", category: "general" },
  { id: 33, prompt: "Какой самый неподходящий момент для фразы «у меня есть для тебя сюрприз»?", type: "open", category: "general" },
  { id: 34, prompt: "«Я не взяточник. Я просто попросил судью ______».", type: "fill", category: "general" },
  { id: 35, prompt: "Новый закон запрещает ______. Страна наконец-то вздохнула с облегчением.", type: "fill", category: "general" },
  { id: 36, prompt: "«Я могу всё объяснить», — сказал человек, которого застали за ______.", type: "fill", category: "general" },
  { id: 37, prompt: "Новая элитная услуга для богатых: ______ за дополнительные деньги.", type: "fill", category: "general" },
  { id: 38, prompt: "Мой учитель физкультуры научил меня трём вещам: ______, ______ и ______.", type: "fill", category: "general" },
  { id: 39, prompt: "Новый стартап предлагает заменить психотерапию на ______.", type: "fill", category: "general" },
  { id: 40, prompt: "Последнее, что хочется услышать от пилота: «______».", type: "fill", category: "general" },
  { id: 41, prompt: "Если бы домашние животные могли подавать на хозяев в суд, первым обвинением стало бы ______.", type: "fill", category: "general" },
  { id: 42, prompt: "Новый курс по личностному росту обещает научить вас ______ за 3 дня.", type: "fill", category: "general" },
  { id: 43, prompt: "Худшая вещь, которую можно найти в коробке Lost & Found.", type: "open", category: "general" },
  { id: 44, prompt: "Самое неподходящее место для парковки.", type: "open", category: "general" },
  { id: 45, prompt: "Что деревья думают о людях, когда те собирают их сок?", type: "open", category: "general" },
  { id: 46, prompt: "Что Наполеон написал бы в своём профиле Tinder?", type: "open", category: "general" },
  { id: 47, prompt: "Переименуй известную литературную классику, добавив слово «жопа».", type: "open", category: "general" },
  { id: 48, prompt: "Совет для тех, кто впервые оказался в тюрьме: ______.", type: "fill", category: "general" },
  { id: 49, prompt: "Никогда не бери автостопщика, который говорит: «______».", type: "fill", category: "general" },
  { id: 50, prompt: "Чтобы избавиться от неприятного соседа, попробуй ______.", type: "fill", category: "general" },
  { id: 51, prompt: "Чем можно заменить туалетную бумагу в экстренной ситуации?", type: "open", category: "general" },
  { id: 52, prompt: "Плохое название для утреннего ток-шоу.", type: "open", category: "general" },
  { id: 53, prompt: "Что точно не стоит писать в графе «Причина смерти»?", type: "open", category: "general" },
  { id: 54, prompt: "Самое неподходящее место для проведения корпоративного тимбилдинга — ______.", type: "fill", category: "general" },
  { id: 55, prompt: "«Уважаемые жильцы! Просим вас прекратить хранить ______ в подъезде».", type: "fill", category: "general" },
  { id: 56, prompt: "Самая неудачная фраза для надписи на свадебном торте.", type: "open", category: "general" },
  { id: 57, prompt: "Какое новое правило стоило бы ввести в общественном транспорте?", type: "open", category: "general" },
  { id: 58, prompt: "«Извините, ваш заказ задерживается, потому что курьер ______».", type: "fill", category: "general" },
  { id: 59, prompt: "Какой самый неудачный способ объявить о беременности?", type: "open", category: "general" },
  { id: 60, prompt: "Что обнаружили археологи внутри древнего саркофага, но решили никому не рассказывать?", type: "open", category: "general" },
  { id: 61, prompt: "Самая неуместная вещь, которую можно написать в графе «особые приметы» при поиске пропавшего человека.", type: "open", category: "general" },
  { id: 62, prompt: "Что категорически запрещено делать на первом собрании тайного общества?", type: "open", category: "general" },
  { id: 63, prompt: "Какую профессию выбрал бы человек, который ненавидит людей?", type: "open", category: "general" },
  { id: 64, prompt: "Какой самый странный пункт может быть в правилах пользования общественным туалетом?", type: "open", category: "general" },
  { id: 65, prompt: "Какой самый неудачный способ привлечь внимание Бога?", type: "open", category: "general" },
  { id: 66, prompt: "Что могло бы стать причиной отзыва всех экземпляров Библии?", type: "open", category: "general" },
  { id: 67, prompt: "«Поздравляем, вы прошли все этапы отбора. Осталось только ______».", type: "fill", category: "general" },
  { id: 68, prompt: "Какое самое неожиданное хобби может быть у серийного убийцы?", type: "open", category: "general" },
  { id: 69, prompt: "Самое неожиданное, что можно услышать от человека, который продаёт тебе подержанный автомобиль.", type: "open", category: "general" },
  { id: 70, prompt: "Самое неподходящее название для книги о воспитании детей.", type: "open", category: "general" },
  { id: 71, prompt: "Какую фразу можно услышать от экскурсовода в музее пыток?", type: "open", category: "general" },
  { id: 72, prompt: "Что может заставить робота впервые испытать экзистенциальный кризис?", type: "open", category: "general" },
  { id: 73, prompt: "«В целях экономии бюджета государство решило заменить ______ на ______».", type: "fill", category: "general" },
  { id: 74, prompt: "Какую фразу лучше не услышать от сотрудника морга?", type: "open", category: "general" },
  { id: 75, prompt: "Самое неподходящее название для нового религиозного движения.", type: "open", category: "general" },
  { id: 76, prompt: "«Ваше заявление рассмотрено. К сожалению, вы слишком ______ для получения данной услуги».", type: "fill", category: "general" },
  { id: 77, prompt: "Что могло бы заставить инопланетян немедленно покинуть Землю?", type: "open", category: "general" },
  { id: 78, prompt: "Что можно написать в графе «цель визита», если ты пришёл в полицейский участок без приглашения?", type: "open", category: "general" },
  { id: 79, prompt: "Самая неудачная фраза для рекламного плаката пластической хирургии.", type: "open", category: "general" },
  { id: 80, prompt: "Какой вопрос человечество должно было задать себе ещё до изобретения интернета?", type: "open", category: "general" },
  { id: 81, prompt: "Какую фразу Лера чаще всего произносит перед тем, как начать новый проект?", type: "open", category: "personal" },
  { id: 82, prompt: "Самая вероятная причина, по которой Леру исключат из Строги.", type: "open", category: "personal" },
  { id: 83, prompt: "Какой самый сомнительный стартап могла бы запустить Лера?", type: "open", category: "personal" },
  { id: 84, prompt: "Какую фразу Лера напишет в дипломе вместо заключения?", type: "open", category: "personal" },
  { id: 85, prompt: "Если бы Лера стала персонажем криминального сериала, её преступлением было бы ______.", type: "fill", category: "personal" },
  { id: 86, prompt: "Самая неподходящая фраза для защиты диплома Леры.", type: "open", category: "personal" },
  { id: 87, prompt: "Что Лера могла бы заказать на маркетплейсе в 3 часа ночи, а потом объяснять всем необходимость покупки?", type: "open", category: "personal" },
  { id: 88, prompt: "«Лера, мы понимаем, что ты дизайнер, но зачем ты нарисовала ______ на семейном портрете?»", type: "fill", category: "personal" },
  { id: 89, prompt: "Какую фразу можно услышать от Леры за секунду до полного хаоса?", type: "open", category: "personal" },
  { id: 90, prompt: "Что Лера могла бы добавить в своё свадебное меню, даже если свадьбы пока нет?", type: "open", category: "personal" },
  { id: 91, prompt: "Какой самый странный пункт можно обнаружить в списке требований Леры к будущему мужу?", type: "open", category: "personal" },
  { id: 92, prompt: "Что Лера могла бы случайно признать в прямом эфире?", type: "open", category: "personal" },
  { id: 93, prompt: "Если бы Лера была злодеем, какой была бы её самая нелепая мотивация?", type: "open", category: "personal" },
  { id: 94, prompt: "Какой самый сомнительный пункт был бы в правилах проживания с Лерой?", type: "open", category: "personal" },
  { id: 95, prompt: "Какое самое сомнительное достижение Лера могла бы добавить в своё портфолио?", type: "open", category: "personal" },
  { id: 96, prompt: "Если бы Лера оказалась в средневековье, за что её первой сожгли бы на костре?", type: "open", category: "personal" },
  { id: 97, prompt: "Что Лера могла бы назвать своим главным достижением, хотя это совершенно не достижение?", type: "open", category: "personal" },
  { id: 98, prompt: "Какой секретный ингредиент Лера могла бы добавить в свой фирменный коктейль?", type: "open", category: "personal" },
  { id: 99, prompt: "«Лера, мы не осуждаем ваши решения, но зачем вам понадобились ______ в таком количестве?»", type: "fill", category: "personal" },
  { id: 100, prompt: "Какое самое странное сообщение Лера могла бы отправить в чат преподавателей по ошибке?", type: "open", category: "personal" },
  { id: 101, prompt: "Что Лера могла бы потребовать от организаторов собственного похоронного мероприятия?", type: "open", category: "personal" },
  { id: 102, prompt: "«По неизвестным причинам все жители города сегодня получили уведомление от Леры с текстом: ______».", type: "fill", category: "personal" },
  { id: 103, prompt: "Самый неожиданный предмет, который можно продать на аукционе современного искусства.", type: "open", category: "general" },
  { id: 104, prompt: "Какое самое нелепое название можно дать перформансу продолжительностью 8 часов", type: "open", category: "general" },
  { id: 105, prompt: "Какое название подошло бы выставке работ человека, который давно потерял связь с реальностью?", type: "open", category: "general" },
  { id: 106, prompt: "«Поздравляем, ваш близкий человек умер. Хотите оставить отзыв о качестве обслуживания?»", type: "open", category: "general" },
  { id: 107, prompt: "Самое неудачное название для благотворительного фонда помощи сиротам.", type: "open", category: "general" },
  { id: 108, prompt: "Что нельзя писать в открытке на годовщину свадьбы?", type: "open", category: "general" },
  { id: 109, prompt: "Самое подозрительное название для частной клиники репродуктивной медицины.", type: "open", category: "general" },
  { id: 110, prompt: "Самый неудачный способ сообщить родителям, что ты потратил их пенсионные накопления.", type: "open", category: "general" },
  { id: 111, prompt: "Какое самое нелепое условие может быть в договоре о продаже собственной души?", type: "open", category: "general" },
  { id: 112, prompt: "Что нельзя говорить человеку, который только что узнал об измене?", type: "open", category: "general" },
  { id: 113, prompt: "«Дорогие родственники, мы просим вас не открывать ______ до окончания церемонии».", type: "open", category: "general" },
  { id: 114, prompt: "Что может заставить Бога пожалеть о создании человечества?", type: "open", category: "general" },
  { id: 115, prompt: "«Ваш ребёнок вырос и решил стать ______. Приносим наши соболезнования».", type: "fill", category: "general" },
  { id: 116, prompt: "Самый неуместный тост на благотворительном вечере?", type: "open", category: "general" },
  { id: 117, prompt: "Самое сомнительное название для детского дома.", type: "open", category: "general" },
  { id: 118, prompt: "Какую фразу лучше не услышать от человека, который проводит ДНК-тест на отцовство?", type: "open", category: "general" },
  { id: 119, prompt: "Самый неподходящий подарок на выписку из психиатрической клиники.", type: "open", category: "general" },
  { id: 120, prompt: "Какое самое неподходящее название можно дать программе усыновления?", type: "open", category: "general" },
];

/** Выдаёт случайные вопросы без повторов в пределах переданного списка ID. */
export function getRandomUnusedQuiplashQuestions(
  usedQuestionIds: number[],
  count: number,
  includePersonal = true,
): QuiplashQuestion[] {
  const used = new Set(usedQuestionIds);
  const pool = QUIPLASH_QUESTIONS.filter(
    (question) => !used.has(question.id) &&
      (includePersonal || question.category !== "personal"),
  );

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, Math.max(0, count));
}

export function getQuiplashQuestionById(id: number): QuiplashQuestion | null {
  return QUIPLASH_QUESTIONS.find((question) => question.id === id) ?? null;
}
