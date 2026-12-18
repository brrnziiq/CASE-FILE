
import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { getCurrentPlayer } from "../../../lib/playerSession";
import { QUIPLASH_QUESTIONS } from "../../../lib/quiplashQuestions";
import WHO_DID_IT_QUESTIONS from "../../../../data/context-lost-questions.json";
import WHO_DID_IT_SITUATIONS from "../../../../data/context-lost-situations.json";

const QUIPLASH_TOTAL_ROUNDS = 6;
const FIBBAGE_TOTAL_ROUNDS = 12;
const AVITO_TOTAL_ROUNDS = 12;
const WHO_DID_IT_TOTAL_ROUNDS = 3;
const AVITO_PHOTO_COUNT = 44;
const MIN_PLAYERS = 4;
const AVITO_BUCKET = "avito-photos";

function shuffle<T>(items: T[]): T[] {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export async function POST() {
  let createdSessionId: string | null = null;

  try {
    const player = await getCurrentPlayer();

    if (!player) {
      return NextResponse.json(
        { error: "Необходимо войти в комнату." },
        { status: 401 }
      );
    }

    if (player.role !== "host") {
      return NextResponse.json(
        { error: "Только ведущая может запустить игру." },
        { status: 403 }
      );
    }

    const { data: room, error: roomError } = await supabaseAdmin
      .from("rooms")
      .select("id, status, selected_game")
      .eq("id", player.room_id)
      .maybeSingle();

    if (roomError || !room) {
      return NextResponse.json(
        { error: "Не удалось найти комнату." },
        { status: 404 }
      );
    }

    const selectedGame = room.selected_game;

    if (
      room.status !== "preparing" ||
      (selectedGame !== "quiplash" &&
        selectedGame !== "fibbage" &&
        selectedGame !== "avito" &&
        selectedGame !== "who_did_it")
    ) {
      return NextResponse.json(
        { error: "Комната не готова к запуску выбранной игры." },
        { status: 409 }
      );
    }

    const totalRounds =
      selectedGame === "quiplash"
        ? QUIPLASH_TOTAL_ROUNDS
        : selectedGame === "fibbage"
          ? FIBBAGE_TOTAL_ROUNDS
          : selectedGame === "avito"
            ? AVITO_TOTAL_ROUNDS
            : WHO_DID_IT_TOTAL_ROUNDS;

    const { data: activeSession, error: activeError } =
      await supabaseAdmin
        .from("game_sessions")
        .select("id")
        .eq("room_id", player.room_id)
        .in("status", ["waiting", "in_progress"])
        .maybeSingle();

    if (activeError) {
      console.error("Active session lookup error:", activeError);
      return NextResponse.json(
        { error: "Не удалось проверить игровые сессии." },
        { status: 500 }
      );
    }

    if (activeSession) {
      return NextResponse.json(
        { error: "В этой комнате уже есть активная игра." },
        { status: 409 }
      );
    }

    const { data: players, error: playersError } = await supabaseAdmin
      .from("players")
      .select("id, is_ready")
      .eq("room_id", player.room_id)
      .eq("is_playing", true);

    if (playersError) {
      console.error("Players lookup error:", playersError);
      return NextResponse.json(
        { error: "Не удалось получить список участников." },
        { status: 500 }
      );
    }

    const participants = players ?? [];

    if (participants.length < MIN_PLAYERS) {
      return NextResponse.json(
        { error: `Для игры нужно минимум ${MIN_PLAYERS} участника.` },
        { status: 400 }
      );
    }

    const notReadyPlayers = participants.filter(
      (participant) => !participant.is_ready
    );

    if (notReadyPlayers.length > 0) {
      return NextResponse.json(
        {
          error: `Не все игроки готовы. Ожидаем ещё: ${notReadyPlayers.length}.`,
        },
        { status: 400 }
      );
    }

    let selectedFibbageQuestions: {
      id: string;
      prompt: string;
      answer: string;
      explanation: string | null;
    }[] = [];

    if (selectedGame === "quiplash") {
      const pairsPerRound = Math.ceil(participants.length / 2);
      const hostIsPlaying = participants.some(
        (participant) => participant.id === player.id
      );

      if (participants.length % 2 === 1 && !hostIsPlaying) {
        return NextResponse.json(
          {
            error:
              "При нечётном количестве участников ведущая должна играть сама. Включи участие ведущей и запусти Quiplash снова.",
          },
          { status: 400 }
        );
      }

      const questionsNeeded = pairsPerRound * totalRounds;

      if (QUIPLASH_QUESTIONS.length < questionsNeeded) {
        return NextResponse.json(
          {
            error: `Недостаточно вопросов Quiplash. Нужно ${questionsNeeded}, доступно ${QUIPLASH_QUESTIONS.length}.`,
          },
          { status: 400 }
        );
      }
    }

    if (selectedGame === "fibbage") {
      const { data: fibbageQuestions, error: questionsError } =
        await supabaseAdmin
          .from("fibbage_questions")
          .select("id, prompt, answer, explanation");

      if (questionsError) {
        console.error("Fibbage questions lookup error:", questionsError);
        return NextResponse.json(
          { error: "Не удалось загрузить вопросы Fibbage." },
          { status: 500 }
        );
      }

      if (!fibbageQuestions || fibbageQuestions.length < totalRounds) {
        return NextResponse.json(
          {
            error: `Для Fibbage нужно минимум ${totalRounds} вопросов. Доступно: ${fibbageQuestions?.length ?? 0}.`,
          },
          { status: 400 }
        );
      }

      selectedFibbageQuestions = shuffle(fibbageQuestions).slice(
        0,
        totalRounds
      );
    }

    let selectedAvitoImages: string[] = [];

    if (selectedGame === "avito") {
      const { data: storedFiles, error: storageError } =
        await supabaseAdmin.storage.from(AVITO_BUCKET).list("", {
          limit: 100,
          sortBy: { column: "name", order: "asc" },
        });

      if (storageError) {
        console.error("Avito Storage lookup error:", storageError);
        return NextResponse.json(
          { error: "Не удалось получить фотографии Avito из хранилища." },
          { status: 500 }
        );
      }

      const availableNames = new Set(
        (storedFiles ?? []).map((file) => file.name)
      );

      const expectedNames = Array.from(
        { length: AVITO_PHOTO_COUNT },
        (_, index) => `avito_${String(index + 1).padStart(2, "0")}.jpg`
      );

      const missingNames = expectedNames.filter(
        (name) => !availableNames.has(name)
      );

      if (missingNames.length > 0) {
        return NextResponse.json(
          {
            error: `В хранилище не найдены фотографии: ${missingNames.join(", ")}`,
          },
          { status: 400 }
        );
      }

      selectedAvitoImages = shuffle(expectedNames).slice(
        0,
        AVITO_TOTAL_ROUNDS
      );
    }

    if (
      selectedGame === "who_did_it" &&
      (
        WHO_DID_IT_QUESTIONS.length < 12 ||
        WHO_DID_IT_SITUATIONS.length < participants.length * 3
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Недостаточно вопросов или ситуаций для игры «Кто это сделал?».",
        },
        { status: 400 }
      );
    }

    const { data: gameSession, error: sessionError } =
      await supabaseAdmin
        .from("game_sessions")
        .insert({
          room_id: player.room_id,
          game_type: selectedGame,
          status: "in_progress",
          current_round: 1,
          total_rounds: totalRounds,
          phase: "collecting_answers",
          current_pair_order: 1,
          phase_started_at: new Date().toISOString(),
        })
        .select(
          "id, room_id, game_type, status, current_round, total_rounds, phase, current_pair_order"
        )
        .single();

    if (sessionError || !gameSession) {
      console.error("Game session creation error:", sessionError);
      return NextResponse.json(
        { error: "Не удалось создать игровую сессию." },
        { status: 500 }
      );
    }

    createdSessionId = gameSession.id;

    let roundsCreated = 0;
    let pairsPerRound: number | null = null;

    if (selectedGame === "quiplash") {
      pairsPerRound = Math.ceil(participants.length / 2);

      const questionsNeeded = pairsPerRound * totalRounds;

      const selectedQuestions = shuffle(QUIPLASH_QUESTIONS).slice(
        0,
        questionsNeeded
      );

      const roundRows = [];
      let questionIndex = 0;

      for (let roundNumber = 1; roundNumber <= totalRounds; roundNumber++) {
        let playerPairs: { id: string }[][];

        if (participants.length % 2 === 1) {
          // При нечётном количестве ведущая участвует в двух разных парах.
          // Остальные участники распределяются по одной паре каждый.
          const hostParticipant = participants.find(
            (participant) => participant.id === player.id
          );

          if (!hostParticipant) {
            throw new Error(
              "Ведущая должна участвовать в Quiplash при нечётном количестве игроков."
            );
          }

          const otherPlayers = shuffle(
            participants.filter(
              (participant) => participant.id !== player.id
            )
          );

          playerPairs = [
            [hostParticipant, otherPlayers[0]],
            [hostParticipant, otherPlayers[1]],
          ];

          for (let index = 2; index < otherPlayers.length; index += 2) {
            playerPairs.push([
              otherPlayers[index],
              otherPlayers[index + 1],
            ]);
          }

          playerPairs = shuffle(playerPairs);
        } else {
          const shuffledPlayers = shuffle(participants);
          playerPairs = [];

          for (let index = 0; index < shuffledPlayers.length; index += 2) {
            playerPairs.push([
              shuffledPlayers[index],
              shuffledPlayers[index + 1],
            ]);
          }

          playerPairs = shuffle(playerPairs);
        }

        const shuffledPairOrder = shuffle(
          Array.from(
            { length: pairsPerRound },
            (_, index) => index + 1
          )
        );

        for (let pairIndex = 0; pairIndex < playerPairs.length; pairIndex++) {
          const [playerA, playerB] = playerPairs[pairIndex];
          const question = selectedQuestions[questionIndex];

          roundRows.push({
            game_session_id: gameSession.id,
            round_number: roundNumber,
            pair_number: pairIndex + 1,
            display_order: shuffledPairOrder[pairIndex],
            question: question.prompt,
            player_a_id: playerA.id,
            player_b_id: playerB.id,
            status: "answering",
          });

          questionIndex++;
        }
      }

      const { error: roundsError } = await supabaseAdmin
        .from("quiplash_rounds")
        .insert(roundRows);

      if (roundsError) {
        console.error("Quiplash rounds creation error:", roundsError);
        throw new Error("Не удалось создать пары и вопросы Quiplash.");
      }

      roundsCreated = roundRows.length;
    }

    if (selectedGame === "fibbage") {
      const fibbageRoundRows = selectedFibbageQuestions.map(
        (question, index) => ({
          game_session_id: gameSession.id,
          round_number: index + 1,
          question_id: question.id,
          status: "collecting_answers",
        })
      );

      const { data: createdRounds, error: fibbageRoundsError } =
        await supabaseAdmin
          .from("fibbage_rounds")
          .insert(fibbageRoundRows)
          .select("id, round_number, question_id");

      if (fibbageRoundsError || !createdRounds) {
        console.error("Fibbage rounds creation error:", fibbageRoundsError);
        throw new Error("Не удалось создать раунды Fibbage.");
      }

      const correctAnswers = createdRounds.map((round) => {
        const question = selectedFibbageQuestions.find(
          (item) => item.id === round.question_id
        );

        if (!question) {
          throw new Error("Не удалось сопоставить вопрос и ответ Fibbage.");
        }

        return {
          round_id: round.id,
          player_id: null,
          answer: question.answer,
          is_correct: true,
        };
      });

      const { error: answersError } = await supabaseAdmin
        .from("fibbage_answers")
        .insert(correctAnswers);

      if (answersError) {
        console.error("Fibbage correct answers creation error:", answersError);
        throw new Error("Не удалось сохранить правильные ответы Fibbage.");
      }

      roundsCreated = createdRounds.length;
    }

    if (selectedGame === "who_did_it") {
      const allQuestions = shuffle([...WHO_DID_IT_QUESTIONS]);

      const assignments: {
        game_session_id: string;
        batch_number: number;
        player_id: string;
        question: string;
        display_order: number;
      }[] = [];

      for (let batch = 1; batch <= WHO_DID_IT_TOTAL_ROUNDS; batch++) {
        const batchQuestions = allQuestions.slice(
          (batch - 1) * 4,
          batch * 4
        );

        const shuffledPlayers = shuffle(participants);

        shuffledPlayers.forEach((participant, index) => {
          assignments.push({
            game_session_id: gameSession.id,
            batch_number: batch,
            player_id: participant.id,
            question: batchQuestions[randomInt(batchQuestions.length)],
            display_order: index + 1,
          });
        });
      }

      const { error: assignmentError } = await supabaseAdmin
        .from("who_did_it_entries")
        .insert(assignments);

      if (assignmentError) {
        console.error("Who did it assignments error:", assignmentError);
        throw new Error(
          "Не удалось подготовить задания игры «Кто это сделал?». "
        );
      }

      roundsCreated = assignments.length;
    }

    if (selectedGame === "avito") {
      const avitoRoundRows = selectedAvitoImages.map(
        (imageName, index) => ({
          game_session_id: gameSession.id,
          round_number: index + 1,
          image_path: imageName,
          status: "collecting_answers",
        })
      );

      const { error: avitoRoundsError } = await supabaseAdmin
        .from("avito_rounds")
        .insert(avitoRoundRows);

      if (avitoRoundsError) {
        console.error("Avito rounds creation error:", avitoRoundsError);
        throw new Error("Не удалось создать 12 раундов Avito.");
      }

      roundsCreated = avitoRoundRows.length;
    }

    const { data: updatedRoom, error: updateError } =
      await supabaseAdmin
        .from("rooms")
        .update({ status: "in_progress" })
        .eq("id", player.room_id)
        .eq("status", "preparing")
        .select("id, status")
        .maybeSingle();

    if (updateError || !updatedRoom) {
      console.error("Room start error:", updateError);
      throw new Error(
        "Не удалось запустить игру. Состояние комнаты изменилось."
      );
    }

    createdSessionId = null;

    return NextResponse.json({
      success: true,
      gameSession,
      roundsCreated,
      pairsPerRound,
      totalRounds,
      message:
        selectedGame === "quiplash"
          ? `Quiplash запущен. Создано ${roundsCreated} парных заданий.`
          : selectedGame === "fibbage"
            ? `Fibbage запущен. Создано ${roundsCreated} раундов.`
            : selectedGame === "avito"
              ? `Авито запущено. Создано ${roundsCreated} раундов с фотографиями.`
              : `«Кто это сделал?» запущена. Подготовлено ${roundsCreated} заданий.`,
    });
  } catch (error) {
    console.error("Game start API error:", error);

    if (createdSessionId) {
      await supabaseAdmin
        .from("game_sessions")
        .delete()
        .eq("id", createdSessionId);
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Ошибка сервера при запуске игры.",
      },
      { status: 500 }
    );
  }
}
