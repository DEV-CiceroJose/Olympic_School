import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const normalize = (snapshot) => ({ id: snapshot.id, ...snapshot.data() });

const definitions = collection(db, "assessmentDefinitions");

function currentAssessment(snapshot) {
  const assessment = snapshot.data();
  if (!assessment || assessment.supersededBy) {
    throw new Error("Esta versão foi substituída ou não existe. Atualize a lista.");
  }
  return assessment;
}

async function manageAssessment(type, operation) {
  const pointer = doc(db, "activeAssessments", type);
  let observedId;
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await runTransaction(db, async (transaction) => {
        observedId = (await transaction.get(pointer)).data()?.assessmentId;
        return operation(transaction, pointer, observedId);
      });
    } catch (error) {
      // Firestore may evaluate rules before reporting a concurrent pointer change.
      if (error.code !== "permission-denied" || attempt >= 2) throw error;
      const currentId = (await getDocFromServer(pointer)).data()?.assessmentId;
      if (currentId === observedId) throw error;
    }
  }
}

async function selectAssessment(transaction, pointer, activeId, target, replacesId = target.id) {
  // Use the existing pointer to serialize activation and reconcile older data on first use.
  const previous = activeId
    ? [doc(definitions, activeId)]
    : (
        await getDocsFromServer(
          query(definitions, where("type", "==", pointer.id), where("isActive", "==", true)),
        )
      ).docs.map((item) => item.ref);

  for (const reference of previous) {
    if (reference.id !== replacesId) {
      transaction.update(reference, { isActive: false, updatedAt: serverTimestamp() });
    }
  }
  transaction.set(pointer, { assessmentId: target.id });
}

function writeAssessment(transaction, reference, assessment, questions, createdBy) {
  const timestamps = { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  transaction.set(reference, {
    ...assessment,
    questionIds: questions.map((item) => item.id),
    source: "csv",
    createdBy,
    ...timestamps,
  });
  for (const question of questions) {
    const { correctOption, explanation, assessmentId: _assessmentId, ...publicQuestion } = question;
    transaction.set(doc(reference, "questions", question.id), { ...publicQuestion, ...timestamps });
    transaction.set(doc(reference, "answerKeys", question.id), {
      correctOption,
      explanation,
      ...timestamps,
    });
  }
}

async function loadQuestions(reference, assessment) {
  const [questions, keys] = await Promise.all([
    getDocsFromServer(collection(reference, "questions")),
    getDocsFromServer(collection(reference, "answerKeys")),
  ]);
  const byId = new Map(questions.docs.map((item) => [item.id, item.data()]));
  const keysById = new Map(keys.docs.map((item) => [item.id, item.data()]));
  const ids = assessment.questionIds;
  if (
    !Array.isArray(ids) ||
    ids.length !== assessment.questionCount ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !byId.has(id) || !keysById.has(id))
  ) {
    throw new Error("Há questões ou gabaritos faltando nesta avaliação.");
  }
  return ids.map((id) => ({ ...byId.get(id), ...keysById.get(id), id }));
}

export const assessmentAdminRepository = {
  async publish({ assessment, questions }, previousId) {
    const user = auth.currentUser;
    if (!user) throw new Error("Faça login novamente.");
    const reference = doc(definitions, assessment.id);
    const previousRef = previousId ? doc(definitions, previousId) : null;

    await manageAssessment(assessment.type, async (transaction, pointer, activeId) => {
      if ((await transaction.get(reference)).exists()) {
        throw new Error("Este código de avaliação já existe. Use outro código.");
      }
      const previous = previousRef ? currentAssessment(await transaction.get(previousRef)) : null;
      if (
        previous &&
        (previous.type !== assessment.type || previous.version + 1 !== assessment.version)
      ) {
        throw new Error("A versão da avaliação mudou. Abra a edição novamente.");
      }
      const isActive = previous?.isActive ?? assessment.isActive;
      if (isActive && questions.some((question) => !question.isActive)) {
        throw new Error("Todas as questões precisam estar ativas para disponibilizar a avaliação.");
      }

      if (isActive) {
        await selectAssessment(transaction, pointer, activeId, reference, previousId);
      }
      if (previousRef) {
        transaction.update(previousRef, {
          isActive: false,
          supersededBy: assessment.id,
          updatedAt: serverTimestamp(),
        });
      }
      writeAssessment(
        transaction,
        reference,
        { ...assessment, isActive, ...(previousId ? { revisionOf: previousId } : {}) },
        questions,
        user.uid,
      );
    });
  },
  async loadForEdit(id) {
    const reference = doc(definitions, id);
    const assessment = currentAssessment(await getDocFromServer(reference));
    const questions = await loadQuestions(reference, assessment);
    return { assessment: { ...assessment, id }, questions };
  },
  async setActive(id, type, isActive) {
    const reference = doc(definitions, id);
    await manageAssessment(type, async (transaction, pointer, activeId) => {
      const assessment = currentAssessment(await transaction.get(reference));
      if (assessment.type !== type) throw new Error("O tipo da avaliação mudou. Atualize a lista.");
      if (assessment.isActive === isActive) return;
      if (isActive) {
        const questions = await loadQuestions(reference, assessment);
        if (questions.some((question) => !question.isActive)) {
          throw new Error("Edite a avaliação e ative todas as questões antes de disponibilizá-la.");
        }
        await selectAssessment(transaction, pointer, activeId, reference);
      } else if (activeId === id) {
        transaction.delete(pointer);
      }
      transaction.update(reference, { isActive, updatedAt: serverTimestamp() });
    });
  },
  async definitions() {
    const snapshot = await getDocs(query(definitions, orderBy("createdAt", "desc")));
    return snapshot.docs.map(normalize);
  },
  async sessions() {
    const snapshot = await getDocs(
      query(collection(db, "assessmentSessions"), orderBy("startedAt", "desc"), limit(500)),
    );
    return snapshot.docs.map(normalize);
  },
};
