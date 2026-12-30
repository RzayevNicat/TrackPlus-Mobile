import { useState } from 'react';

import { getErrorMessage } from '@/api/errors';
import {
  managerKeys,
  useBuildingTypesQuery,
  useBusinessActivitiesQuery,
  useManagerMutation,
} from '@/api/manager/queries';
import { accountApi } from '@/api/manager/service';
import {
  BUILDING_TYPE_FIELDS,
  BuildingType,
  type AddressExtraField,
  type BuildingTypeValue,
  type CompanyDetail,
  type CompanyDetailUpdate,
  type CorporateMe,
} from '@/api/manager/types';
import { TextField, useToast } from '@/components/ui';
import { required, validateVoen } from '@/utils/person';

import { AddressPicker } from './AddressPicker';
import { PersonFields, personErrors, trimPerson, type PersonValues } from './PersonForm';
import { SelectField } from './Select';
import { Sheet } from './Sheet';

/** Öz məlumatlarını redaktə etmək */
export function EditProfileSheet({ me, onClose }: { me: CorporateMe; onClose: () => void }) {
  const toast = useToast();
  const [person, setPerson] = useState<PersonValues>({
    firstName: me.firstName ?? '',
    lastName: me.lastName ?? '',
    fatherName: me.fatherName ?? '',
    email: me.email ?? '',
    phoneNumber: me.phoneNumber ?? '',
    identityCardSeriesNumber: me.identityCardSeriesNumber ?? '',
    personalIdentificationFinCode: me.personalIdentificationFinCode ?? '',
  });
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    () => accountApi.updateMe(trimPerson(person)),
    [managerKeys.me],
    managerKeys.me,
  );
  const submit = () => {
    setSubmitted(true);
    if (Object.values(personErrors(person)).some(Boolean)) return;
    mutation.mutate(undefined, {
      onSuccess: (message) => {
        onClose();
        toast.success(message || 'Yadda saxlanıldı');
      },
    });
  };
  return (
    <Sheet
      title="Məlumatları redaktə et"
      onClose={onClose}
      error={mutation.error && getErrorMessage(mutation.error)}
      submit={{ title: 'Yadda saxla', onPress: submit, loading: mutation.isPending }}
    >
      <PersonFields
        values={person}
        onChange={(patch) => setPerson((p) => ({ ...p, ...patch }))}
        showErrors={submitted}
      />
    </Sheet>
  );
}

const EXTRA_LABELS: Record<AddressExtraField, string> = {
  apartmentName: 'Binanın adı',
  entrance: 'Giriş',
  floor: 'Mərtəbə',
  flatNumber: 'Mənzil nömrəsi',
  houseNumber: 'Evin nömrəsi',
};
const NUMERIC_FIELDS: AddressExtraField[] = ['floor', 'flatNumber'];

/** Şirkət məlumatlarını redaktə etmək (yalnız direktor) */
export function EditCompanySheet({ company, onClose }: { company: CompanyDetail; onClose: () => void }) {
  const toast = useToast();
  const address = company.actualAddress;
  const activities = useBusinessActivitiesQuery();
  const buildingTypes = useBuildingTypesQuery();

  const [companyName, setCompanyName] = useState(company.companyName ?? '');
  const [voen, setVoen] = useState(company.voen ?? '');
  const [legalAddress, setLegalAddress] = useState(company.legalAddress ?? '');
  const [activityId, setActivityId] = useState(company.businessActivity?.id);
  const [point, setPoint] = useState(address ? { latitude: address.latitude, longitude: address.longitude } : null);
  const [addressText, setAddressText] = useState(address?.addressInformation ?? '');
  const [buildingType, setBuildingType] = useState<BuildingTypeValue>(
    address?.buildingType ?? BuildingType.BusinessCenter,
  );
  const [extra, setExtra] = useState<Record<AddressExtraField, string>>({
    apartmentName: address?.apartmentName ?? '',
    entrance: address?.entrance ?? '',
    floor: address?.floor != null ? String(address.floor) : '',
    flatNumber: address?.flatNumber != null ? String(address.flatNumber) : '',
    houseNumber: address?.houseNumber ?? '',
  });
  const [submitted, setSubmitted] = useState(false);
  const mutation = useManagerMutation(
    (data: CompanyDetailUpdate) => accountApi.updateCompany(data),
    [managerKeys.company],
    managerKeys.company,
  );

  const fields = BUILDING_TYPE_FIELDS[buildingType] ?? [];
  const extraError = (f: AddressExtraField) =>
    required(extra[f]) ?? (NUMERIC_FIELDS.includes(f) && !/^-?\d+$/.test(extra[f].trim()) ? 'Rəqəm daxil edin' : null);
  const text = (f: AddressExtraField) => (fields.includes(f) ? extra[f].trim() : null);
  const number = (f: AddressExtraField) => (fields.includes(f) ? Number(extra[f]) : null);
  const pointError = point ? null : 'Xəritədən ünvanı seçin';

  const submit = () => {
    setSubmitted(true);
    if (!point || !activityId) return;
    if (required(companyName) || validateVoen(voen) || required(legalAddress) || fields.some(extraError)) return;
    mutation.mutate(
      {
        companyName: companyName.trim(),
        voen: voen.trim(),
        legalAddress: legalAddress.trim(),
        businessActivityId: activityId,
        actualAddress: {
          buildingType,
          addressInformation: addressText.trim() || null,
          ...point,
          apartmentName: text('apartmentName'),
          entrance: text('entrance'),
          floor: number('floor'),
          flatNumber: number('flatNumber'),
          houseNumber: text('houseNumber'),
        },
      },
      {
        onSuccess: (message) => {
          onClose();
          toast.success(message || 'Yadda saxlanıldı');
        },
      },
    );
  };
  const show = (e: string | null) => (submitted ? e : null);

  return (
    <Sheet
      title="Şirkəti redaktə et"
      onClose={onClose}
      error={(submitted && pointError) || (mutation.error && getErrorMessage(mutation.error))}
      submit={{ title: 'Yadda saxla', onPress: submit, loading: mutation.isPending }}
    >
      <TextField
        label="Şirkətin adı"
        value={companyName}
        onChangeText={setCompanyName}
        autoCapitalize="sentences"
        error={show(required(companyName))}
      />
      <TextField
        label="VÖEN"
        value={voen}
        onChangeText={(t) => setVoen(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={10}
        error={show(validateVoen(voen))}
      />
      <TextField
        label="Hüquqi ünvan"
        value={legalAddress}
        onChangeText={setLegalAddress}
        autoCapitalize="sentences"
        error={show(required(legalAddress))}
      />
      <SelectField
        label="Fəaliyyət sahəsi"
        placeholder="Seçin"
        options={activities.data?.map((a) => ({ value: a.id, label: a.activityName }))}
        source={activities}
        value={activityId}
        onChange={setActivityId}
        error={submitted && !activityId ? 'Fəaliyyət sahəsini seçin' : null}
      />
      <AddressPicker
        point={point}
        address={addressText}
        onChangePoint={setPoint}
        onChangeAddress={setAddressText}
      />
      <SelectField
        label="Bina növü"
        placeholder="Bina növünü seçin"
        options={buildingTypes.data?.map((b) => ({ value: b.value as BuildingTypeValue, label: b.label }))}
        source={buildingTypes}
        value={buildingType}
        onChange={(v) => v !== undefined && setBuildingType(v)}
      />
      {fields.map((f) => (
        <TextField
          key={f}
          label={EXTRA_LABELS[f]}
          value={extra[f]}
          onChangeText={(t) => setExtra((e) => ({ ...e, [f]: t }))}
          keyboardType={NUMERIC_FIELDS.includes(f) ? 'numbers-and-punctuation' : 'default'}
          error={show(extraError(f))}
        />
      ))}
    </Sheet>
  );
}
