import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { groupService, questionsService, type AnswerBody, type MyGroupsParams } from './questions';

export const groupKeys = {
  all: ['groups'] as const,
  detail: (groupId: string) => ['groups', 'detail', groupId] as const,
  questions: (groupId: string) => ['groups', 'questions', groupId] as const,
  list: (p: MyGroupsParams) => ['groups', 'my', p.isActive, p.page, p.pageSize] as const,
};

/** GET /api/Questions/my/groups: aktiv (IsActive=true) və ya deaktiv (IsActive=false) qruplar */
export const useMyGroupsQuery = (params: MyGroupsParams) =>
  useQuery({
    queryKey: groupKeys.list(params),
    queryFn: () => questionsService.getMyGroups(params),
    placeholderData: keepPreviousData,
  });

/** GET /api/MyGroups/{groupId}: qrup başlığı (ad, dövr, interval, üzv sayı) */
export const useGroupDetailQuery = (groupId: string) =>
  useQuery({
    queryKey: groupKeys.detail(groupId),
    queryFn: () => groupService.getGroup(groupId),
    enabled: !!groupId,
  });

/** GET /api/Questions/my/groups/{groupId}: qrupun sualları */
export const useGroupQuestionsQuery = (groupId: string) =>
  useQuery({
    queryKey: groupKeys.questions(groupId),
    queryFn: () => groupService.getGroupQuestions(groupId),
    enabled: !!groupId,
  });

/** POST /api/Questions/my/answers: uğurlu olarsa qrupun sualları yenidən yüklənir */
export const useAnswerMutation = (groupId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AnswerBody) => groupService.answer(body),
    // Xəta kodlarına uyğun mesajı AnswerForm özü göstərir
    meta: { silentError: true },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupKeys.questions(groupId) }),
  });
};
